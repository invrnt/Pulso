package main

import (
	"encoding/json"
	"fmt"
	"log"
	"net"
	"net/http"
	"strings"
	"sync"
	"time"

	"github.com/skip2/go-qrcode"
)

func handler(key, pin string, st *studio, discover func() []networkLink) http.Handler {
	var mu sync.Mutex
	var next time.Time
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("X-Frame-Options", "DENY")
		w.Header().Set("Referrer-Policy", "no-referrer")
		if strings.HasPrefix(r.URL.Path, "/media/") && (r.Method == "GET" || r.Method == "HEAD") {
			st.serveClip(w, r)
			return
		}
		if r.URL.Path == "/" && r.Method == "GET" {
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			if host, _, _ := net.SplitHostPort(r.RemoteAddr); !net.ParseIP(host).IsLoopback() {
				log.Print("Panel requested from ", host)
			}
			w.Write(panel)
			return
		}
		if r.URL.Path == "/pair" && r.Method == "POST" && r.Header.Get("X-Pin") != "" {
			mu.Lock()
			if time.Now().Before(next) {
				mu.Unlock()
				w.WriteHeader(429)
				return
			}
			next = time.Now().Add(time.Second)
			mu.Unlock()
			if r.Header.Get("X-Pin") != pin {
				w.WriteHeader(403)
				return
			}
			fmt.Fprint(w, key)
			return
		}
		if r.Method != "POST" || r.Header.Get("X-Pulso") != key {
			w.WriteHeader(403)
			return
		}
		switch r.URL.Path {
		case "/qr":
			host, _, err := net.SplitHostPort(r.RemoteAddr)
			if err != nil || !net.ParseIP(host).IsLoopback() {
				w.WriteHeader(403)
				return
			}
			type card struct {
				URL, Device   string
				PNG           []byte
				PIN, Firewall string
			}
			cards := []card{}
			links := discover()
			if phone := r.URL.Query().Get("phone"); phone != "" {
				links = routeTo(phone, links)
			}
			for _, link := range links {
				png, err := qrcode.Encode(link.URL+"#"+key, qrcode.Medium, -5)
				if err != nil {
					w.WriteHeader(500)
					return
				}
				cards = append(cards, card{link.URL, link.Device, png, pin, firewallHint(link, r.URL.Query().Get("phone"))})
			}
			json.NewEncoder(w).Encode(cards)
			return
		default:
			st.ServeHTTP(w, r)
		}
	})
}
