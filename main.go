package main

import (
	"bytes"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"log"
	"math/big"
	"net"
	"net/http"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"time"
)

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
			log.Fatal("Audios exceeds 47 MiB or 960 files")
		}
		seed, e := initial(files)
		if e != nil {
			log.Fatal(e)
		}
		st.data, err = json.Marshal(seed)
	}
	if err != nil {
		log.Fatal(err)
	}
	var project Project
	if json.Unmarshal(st.data, &project) != nil || !valid(project) {
		log.Fatal("Invalid Pulso.json")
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
	st.key = key
	st.lib, st.data, err = compileLibrary(project, library{}, key)
	if err != nil {
		log.Fatal(err)
	}
	listener, err := net.Listen("tcp4", ":8765")
	if err != nil {
		log.Fatal(err)
	}
	url := func(host string) string { return "http://" + host + ":8765/#" + key }
	fmt.Println("PULSO | Keep this window open. Press Ctrl+C to quit.")
	fmt.Println("PC:", url("127.0.0.1"))
	for _, link := range networks() {
		fmt.Println("Android", link.Device, link.URL, " PIN:", pin)
	}
	openPanel(url("127.0.0.1"))
	server := http.Server{Handler: handler(key, pin, st, networks), ReadHeaderTimeout: 5 * time.Second, IdleTimeout: 30 * time.Second, MaxHeaderBytes: 8192}
	log.Fatal(server.Serve(listener))
}
