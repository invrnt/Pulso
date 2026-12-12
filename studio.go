package main

import (
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

const limit = 64 << 20

type Pad struct {
	Name, Icon, Color, Key, Mode, Audio string
	Volume, In, Out                     float64
	Loop                                bool
}
type Bank struct {
	Name string
	Pads []*Pad
}
type Project struct {
	Banks  []Bank
	Master float64
	Mix    bool
}

func valid(p Project) bool {
	if len(p.Banks) < 1 || len(p.Banks) > 32 || p.Master < 0 || p.Master > 100 {
		return false
	}
	for _, b := range p.Banks {
		if len(b.Pads) < 1 || len(b.Pads) > 120 {
			return false
		}
		for _, a := range b.Pads {
			if a == nil {
				continue
			}
			if a.Volume < 0 || a.Volume > 100 || a.In < 0 || a.Out < 0 || a.In > 30 || a.Out > 30 || (!strings.HasPrefix(a.Audio, "data:audio/wav;base64,") && !strings.HasPrefix(a.Audio, "data:audio/mpeg;base64,")) {
				return false
			}
		}
	}
	return true
}
func initial(files []string) Project {
	p := Project{Master: 100}
	for i, f := range files {
		if i%30 == 0 {
			p.Banks = append(p.Banks, Bank{fmt.Sprintf("Paleta %d", i/30+1), make([]*Pad, 30)})
		}
		raw, e := os.ReadFile(f)
		if e != nil {
			panic(e)
		}
		ext := filepath.Ext(f)
		mime := "wav"
		if strings.EqualFold(ext, ".mp3") {
			mime = "mpeg"
		}
		p.Banks[i/30].Pads[i%30] = &Pad{Name: strings.TrimSuffix(filepath.Base(f), ext), Volume: 100, Icon: "▶", Mode: "auto", Audio: "data:audio/" + mime + ";base64," + base64.StdEncoding.EncodeToString(raw)}
	}
	if len(files) == 0 {
		p.Banks = []Bank{{"Paleta 1", make([]*Pad, 30)}}
	}
	return p
}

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
