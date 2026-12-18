package main

import (
	"bytes"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"net/http"
	"strings"
	"time"
)

// The full JSON remains portable. Browsers normally receive only the board.
// A capability is stable across edits but expires when Pulso exits.
type clip struct {
	encoded     string
	raw         []byte
	contentType string
}
type library struct {
	board []byte
	clips map[string]*clip
}

func compileLibrary(p Project, previous library, key string) (library, []byte, error) {
	var empty library
	for _, b := range p.Banks {
		for _, pad := range b.Pads {
			if pad == nil {
				continue
			}
			if old := previous.clips[pad.Audio]; old != nil {
				pad.Audio = old.encoded
			}
		}
	}
	if !valid(p) {
		return empty, nil, errors.New("invalid palette or missing clip")
	}
	full, err := json.Marshal(p)
	if err != nil {
		return empty, nil, err
	}
	if len(full) > limit {
		return empty, nil, errors.New("collection too large")
	}
	lib := library{clips: make(map[string]*clip)}
	refs := make(map[string]string)
	for path, c := range previous.clips {
		refs[c.encoded] = path
	}
	for _, b := range p.Banks {
		for _, pad := range b.Pads {
			if pad == nil {
				continue
			}
			if path := refs[pad.Audio]; path != "" {
				if c := previous.clips[path]; c != nil {
					lib.clips[path] = c
				}
				pad.Audio = path
				continue
			}
			prefix, encoded, _ := strings.Cut(pad.Audio, ",")
			raw, e := base64.StdEncoding.DecodeString(encoded)
			if e != nil || len(raw) == 0 {
				return empty, nil, errors.New("invalid embedded audio")
			}
			mac := hmac.New(sha256.New, []byte(key))
			mac.Write(raw)
			path := "/media/" + hex.EncodeToString(mac.Sum(nil))
			lib.clips[path] = &clip{pad.Audio, raw, strings.TrimSuffix(strings.TrimPrefix(prefix, "data:"), ";base64")}
			refs[pad.Audio] = path
			pad.Audio = path
		}
	}
	lib.board, err = json.Marshal(p)
	return lib, full, err
}

func (s *studio) serveClip(w http.ResponseWriter, r *http.Request) {
	s.Lock()
	c := s.lib.clips[r.URL.Path]
	s.Unlock()
	if c == nil {
		http.NotFound(w, r)
		return
	}
	w.Header().Set("Content-Type", c.contentType)
	w.Header().Set("Cross-Origin-Resource-Policy", "same-origin")
	http.ServeContent(w, r, "", time.Time{}, bytes.NewReader(c.raw))
}
