package main

import (
	"encoding/json"
	"fmt"
	"io"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"strconv"
	"sync"
	"time"
)

type studio struct {
	sync.Mutex
	path         string
	key          string
	lib          library
	wake         chan struct{}
	remoteSeen   time.Time
	preview      *int
	previewUntil time.Time
	data         []byte
	rev          int
	commands     []string
	status       json.RawMessage
	seen         time.Time
}

func (s *studio) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	host, _, _ := net.SplitHostPort(r.RemoteAddr)
	local := net.ParseIP(host).IsLoopback()
	var body []byte
	if r.URL.Path == "/save" || r.URL.Path == "/host" {
		size := int64(limit)
		if r.URL.Path == "/host" {
			size = 8192
		}
		var err error
		body, err = io.ReadAll(http.MaxBytesReader(w, r.Body, size))
		if err != nil {
			w.WriteHeader(413)
			return
		}
	}
	q := r.URL.Query()
	if r.URL.Path == "/save" {
		s.save(w, q.Get("rev"), body)
		return
	}
	s.Lock()
	if r.URL.Path == "/board" || r.URL.Path == "/project" {
		data := s.lib.board
		if r.URL.Path == "/project" {
			data = s.data
		}
		w.Header().Set("X-Revision", fmt.Sprint(s.rev))
		if time.Since(s.seen) < 5*time.Second {
			var hostState struct {
				Bank int `json:"bank"`
			}
			if json.Unmarshal(s.status, &hostState) == nil {
				w.Header().Set("X-Host-Bank", fmt.Sprint(hostState.Bank))
			}
		}
		s.Unlock()
		w.Header().Set("Content-Type", "application/json")
		w.Write(data)
		return
	}
	defer s.Unlock()
	if time.Since(s.seen) > 5*time.Second {
		s.status = nil
		s.commands = nil
	}
	switch r.URL.Path {
	case "/volume":
		level, err := strconv.Atoi(q.Get("level"))
		if err != nil || level < 0 || level > 100 {
			w.WriteHeader(400)
			return
		}
		if q.Get("rev") != fmt.Sprint(s.rev) {
			w.WriteHeader(409)
			return
		}
		s.preview = &level
		s.previewUntil = time.Now().Add(10 * time.Second)
		s.signal()
	case "/command":
		if q.Get("id") != "stop" && q.Get("rev") != fmt.Sprint(s.rev) {
			w.WriteHeader(409)
			return
		}
		if s.status == nil {
			w.WriteHeader(503)
			return
		}
		id := q.Get("id")
		if len(id) > 12 || id == "" {
			w.WriteHeader(400)
			return
		}
		if id == "stop" {
			s.commands = nil
		}
		if len(s.commands) >= 48 {
			w.WriteHeader(429)
			return
		}
		s.commands = append(s.commands, id)
		s.signal()
	case "/host":
		if !local {
			w.WriteHeader(403)
			return
		}
		if !json.Valid(body) {
			w.WriteHeader(400)
			return
		}
		s.seen = time.Now()
		s.status = body
		if len(s.commands) == 0 && q.Get("wait") == fmt.Sprint(s.rev) {
			if s.wake == nil {
				s.wake = make(chan struct{})
			}
			wake := s.wake
			s.Unlock()
			select {
			case <-wake:
			case <-time.After(250 * time.Millisecond):
			case <-r.Context().Done():
				s.Lock()
				return
			}
			s.Lock()
		}
		if r.Context().Err() != nil {
			return
		}
		json.NewEncoder(w).Encode(map[string]any{"volume": s.liveVolume(), "rev": s.rev, "commands": s.commands, "paired": time.Since(s.remoteSeen) < 4*time.Second})
		s.commands = nil
	case "/sync":
		s.remoteSeen = time.Now()
		json.NewEncoder(w).Encode(map[string]any{"volume": s.liveVolume(), "rev": s.rev, "status": s.status})
	default:
		http.NotFound(w, r)
	}
}

// signal wakes the desktop request immediately when a command arrives.
func (s *studio) signal() {
	if s.wake != nil {
		close(s.wake)
		s.wake = nil
	}
}
func (s *studio) save(w http.ResponseWriter, rev string, body []byte) {
	s.Lock()
	previous := s.lib
	current := fmt.Sprint(s.rev)
	s.Unlock()
	if rev != current {
		w.WriteHeader(409)
		return
	}
	var p Project
	if json.Unmarshal(body, &p) != nil {
		w.WriteHeader(400)
		return
	}
	lib, data, err := compileLibrary(p, previous, s.key)
	if err != nil {
		w.WriteHeader(400)
		return
	}
	f, err := os.CreateTemp(filepath.Dir(s.path), ".pulso-*.tmp")
	if err != nil {
		w.WriteHeader(500)
		return
	}
	defer os.Remove(f.Name())
	_, err = f.Write(data)
	if f.Close() != nil || err != nil {
		w.WriteHeader(500)
		return
	}
	s.Lock()
	defer s.Unlock()
	if rev != fmt.Sprint(s.rev) {
		w.WriteHeader(409)
		return
	}
	if os.Rename(f.Name(), s.path) != nil {
		w.WriteHeader(500)
		return
	}
	s.data = data
	s.lib = lib
	s.preview = nil
	s.rev++
	// Never discard a pending emergency stop when the project changes.
	queued := s.commands
	s.commands = nil
	for _, id := range queued {
		if id == "stop" {
			s.commands = []string{"stop"}
			break
		}
	}
	s.signal()
	fmt.Fprint(w, s.rev)
}

// Called with the studio locked. Recover if the controller disappears mid-drag.
func (s *studio) liveVolume() *int {
	if time.Now().After(s.previewUntil) {
		return nil
	}
	return s.preview
}
