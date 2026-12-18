package main

import (
	"bytes"
	"encoding/json"
	"net/http/httptest"
	"testing"
)

func TestCompactBoard(t *testing.T) {
	const audio = "data:audio/mpeg;base64,YWJjZA=="
	p := Project{Banks: []Bank{{Pads: []*Pad{{Audio: audio}, {Audio: audio}}}}}
	lib, full, err := compileLibrary(p, library{}, "session")
	if err != nil || len(lib.clips) != 1 || bytes.Contains(lib.board, []byte("base64")) {
		t.Fatal(err)
	}
	var board Project
	if err = json.Unmarshal(lib.board, &board); err != nil {
		t.Fatal(err)
	}
	path := board.Banks[0].Pads[0].Audio
	h := handler("session", "12345678", &studio{lib: lib}, networks)
	r := httptest.NewRequest("GET", path, nil)
	r.Header.Set("Range", "bytes=1-2")
	w := httptest.NewRecorder()
	h.ServeHTTP(w, r)
	if w.Code != 206 || w.Body.String() != "bc" {
		t.Fatal(w.Code)
	}
	if _, _, err = compileLibrary(board, library{}, "new"); err == nil {
		t.Fatal("stale capability accepted")
	}
	_, saved, err := compileLibrary(board, lib, "session")
	if err != nil || !bytes.Equal(saved, full) {
		t.Fatal("lost audio on save", err)
	}
}
