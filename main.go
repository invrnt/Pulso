package main

import (
	"bytes"
	"crypto/rand"
	_ "embed"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"github.com/skip2/go-qrcode"
	"log"
	"math/big"
	"net"
	"net/http"
	"os"
	"path/filepath"

	"runtime"
	"strings"
	"sync"
	"time"
)

//go:embed panel.html
var panel []byte

func handler(key, pin string, st *studio, discover func() []networkLink) http.Handler {
	var mu sync.Mutex
	var next time.Time
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("X-Frame-Options", "DENY")
		w.Header().Set("Referrer-Policy", "no-referrer")
		if r.URL.Path == "/" && r.Method == "GET" {
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			if host, _, _ := net.SplitHostPort(r.RemoteAddr); !net.ParseIP(host).IsLoopback() {
				log.Print("Solicitud de panel recibida desde ", host)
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
				URL, Device string
				PNG         []byte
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
				cards = append(cards, card{link.URL, link.Device, png})
			}
			json.NewEncoder(w).Encode(cards)
			return
		default:
			st.ServeHTTP(w, r)
		}
	})
}

func main() {
	if runtime.GOOS == "linux" {
		panel = bytes.ReplaceAll(panel, []byte("Windows"), []byte("Linux"))
	}
	exe, err := os.Executable()
	if err != nil {
		log.Fatal(err)
	}
	if handleCLI(exe) {
		return
	}
	dir := filepath.Join(filepath.Dir(exe), "Audios")
	entries, err := os.ReadDir(dir)
	if err != nil {
		log.Fatal(err)
	}
	var files []string
	for _, entry := range entries {
		if !entry.Type().IsRegular() {
			continue
		}
		switch strings.ToLower(filepath.Ext(entry.Name())) {
		case ".wav", ".mp3":
			files = append(files, filepath.Join(dir, entry.Name()))
		}
	}
	st := &studio{path: filepath.Join(filepath.Dir(exe), "Pulso.json")}
	st.data, err = os.ReadFile(st.path)
	if os.IsNotExist(err) {
		var total int64
		for _, f := range files {
			info, e := os.Stat(f)
			if e != nil {
				log.Fatal(e)
			}
			total += info.Size()
		}
		if total > 47<<20 || len(files) > 960 {
			log.Fatal("Audios supera 47 MiB o 960 archivos")
		}
		st.data, err = json.Marshal(initial(files))
	}
	if err != nil {
		log.Fatal(err)
	}
	var project Project
	if json.Unmarshal(st.data, &project) != nil || !valid(project) {
		log.Fatal("Pulso.json no válido")
	}
	if len(os.Args) == 3 && os.Args[1] == "--export" {
		data, e := json.Marshal(project)
		if e != nil {
			log.Fatal(e)
		}
		html := bytes.Replace(panel, []byte(`id="bundle" type="application/json">null`), append([]byte(`id="bundle" type="application/json">`), data...), 1)
		if e = os.WriteFile(os.Args[2], html, 0600); e != nil {
			log.Fatal(e)
		}
		return
	}
	var secret [16]byte
	if _, err = rand.Read(secret[:]); err != nil {
		log.Fatal(err)
	}
	number, err := rand.Int(rand.Reader, big.NewInt(100000000))
	if err != nil {
		log.Fatal(err)
	}
	pin := fmt.Sprintf("%08d", number)
	key := hex.EncodeToString(secret[:])
	listener, err := net.Listen("tcp4", ":8765")
	if err != nil {
		log.Fatal(err)
	}
	url := func(host string) string { return "http://" + host + ":8765/#" + key }
	fmt.Println("PULSO | Mantenga abierta esta ventana. Para salir pulse Ctrl+C.")
	fmt.Println("PC:", url("127.0.0.1"))
	for _, link := range networks() {
		fmt.Println("Android", link.Device, link.URL, " PIN:", pin)
	}
	openPanel(url("127.0.0.1"))
	server := http.Server{Handler: handler(key, pin, st, networks), ReadHeaderTimeout: 5 * time.Second, IdleTimeout: 30 * time.Second, MaxHeaderBytes: 8192}
	log.Fatal(server.Serve(listener))
}
