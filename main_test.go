package main

import (
	"encoding/json"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestQR(t *testing.T) {
	h := handler("secret", "01234567", nil, func() []networkLink { return []networkLink{{"http://192.168.1.2:8765/", "wlan0"}} })
	for _, c := range []struct {
		addr, key string
		code      int
	}{
		{"192.168.1.3:8000", "secret", 403}, {"127.0.0.1:8000", "", 403}, {"127.0.0.1:8000", "secret", 200}} {
		r := httptest.NewRequest("POST", "/qr", nil)
		r.RemoteAddr = c.addr
		r.Header.Set("X-Pulso", c.key)
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		if w.Code != c.code || (c.code == 200 && w.Body.Len() < 200) {
			t.Fatal(c, w.Code)
		}
	}
}

func TestStudio(t *testing.T) {
	path := filepath.Join(t.TempDir(), "Pulso.json")
	st := &studio{path: path}
	h := handler("token", "12345678", st, networks)
	call := func(endpoint, body, key string, local bool, code int) string {
		t.Helper()
		r := httptest.NewRequest("POST", endpoint, strings.NewReader(body))
		if local {
			r.RemoteAddr = "127.0.0.1:8080"
		}
		r.Header.Set("X-Pulso", key)
		if endpoint == "/pair" {
			r.Header.Set("X-Pin", "12345678")
		}
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		if w.Code != code {
			t.Fatalf("%v: %d", endpoint, w.Code)
		}
		return w.Body.String()
	}
	token := call("/pair", "", "", false, 200)
	call("/project", "", "", false, 403)
	call("/host", "{}", token, false, 403)
	call("/save?rev=0", "{}", token, false, 400)
	seed, err := initial([]string{"Audios/Alert.wav"})
	if err != nil {
		t.Fatal(err)
	}
	data, _ := json.Marshal(seed)
	call("/save?rev=0", string(data), token, false, 200)
	call("/save?rev=0", string(data), token, false, 409)
	disk, e := os.ReadFile(path)
	if e != nil || string(disk) != string(data) || call("/project", "", token, true, 200) != string(data) {
		t.Fatal("persistence")
	}
	call("/command?id=0-0&rev=1", "", token, false, 503)
	call("/host", "{}", token, true, 200)
	call("/command?id=0-0&rev=1", "", token, false, 200)
	call("/command?id=stop", "", token, false, 200)
	if !strings.Contains(call("/host", "{}", token, true, 200), `["stop"]`) {
		t.Fatal("stop")
	}
	if strings.Contains(call("/host", "{}", token, true, 200), "stop") {
		t.Fatal("duplicate")
	}
}

func TestInterfaceSelection(t *testing.T) {
	for _, name := range []string{"docker0", "virbr0", "wg0", "tun0", "br-254"} {
		if priority(name) <= priority("wlp3s0") || priority(name) <= priority("enp2s0") {
			t.Fatal(name)
		}
	}
	for _, addr := range []string{"", "bad", "127.0.0.1", "8.8.8.8", "::1"} {
		if routeTo(addr, nil) != nil {
			t.Fatal(addr)
		}
	}
}
