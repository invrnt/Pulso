package main

import (
	"encoding/json"
	"fmt"
	"io"
	"net"
	"net/http"
	"os"
	"sync"
	"time"
)

type studio struct {
	sync.Mutex
	path     string
	data     []byte
	rev      int
	commands []string
	status   json.RawMessage
	seen     time.Time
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
	s.Lock()
	defer s.Unlock()
	if time.Since(s.seen) > 3*time.Second {
		s.status = nil
		s.commands = nil
	}
	q := r.URL.Query()
	switch r.URL.Path {
	case "/project":
		w.Header().Set("X-Revision", fmt.Sprint(s.rev))
		w.Write(s.data)
	case "/save":
		if q.Get("rev") != fmt.Sprint(s.rev) {
			w.WriteHeader(409)
			return
		}
		var p Project
		if json.Unmarshal(body, &p) != nil || !valid(p) {
			w.WriteHeader(400)
			return
		}
		tmp := s.path + ".tmp"
		if os.WriteFile(tmp, body, 0600) != nil || os.Rename(tmp, s.path) != nil {
			w.WriteHeader(500)
			return
		}
		s.data = body
		s.rev++
		s.commands = nil
		fmt.Fprint(w, s.rev)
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
		json.NewEncoder(w).Encode(map[string]any{"rev": s.rev, "commands": s.commands})
		s.commands = nil
	case "/sync":
		json.NewEncoder(w).Encode(map[string]any{"rev": s.rev, "status": s.status})
	default:
		http.NotFound(w, r)
	}
}
