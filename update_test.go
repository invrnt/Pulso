package main

import (
	"crypto/sha256"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestReplace(t *testing.T) {
	dir := t.TempDir()
	exe := filepath.Join(dir, "pulso")
	for _, file := range []string{exe, filepath.Join(dir, "Pulso.json")} {
		if err := os.WriteFile(file, []byte("old"), 0600); err != nil {
			t.Fatal(err)
		}
	}
	digest := fmt.Sprintf("sha256:%x", sha256.Sum256([]byte("new")))
	if replaceBinary(exe, strings.NewReader("bad"), digest) == nil {
		t.Fatal("accepted corruption")
	}
	if got, _ := os.ReadFile(exe); string(got) != "old" {
		t.Fatal("lost binary")
	}
	if e := replaceBinary(exe, strings.NewReader("new"), digest); e != nil {
		t.Fatal(e)
	}
	if got, _ := os.ReadFile(exe); string(got) != "new" {
		t.Fatal("no update")
	}
	if got, _ := os.ReadFile(filepath.Join(dir, "Pulso.json")); string(got) != "old" {
		t.Fatal("lost data")
	}
}

func TestStableVersion(t *testing.T) {
	for _, tag := range []string{"", "v2.3.1-rc", "v2.0", "v2.01.0", "v2.3.4/.."} {
		if _, ok := stableVersion(tag); ok {
			t.Fatal(tag)
		}
	}
	if v, ok := stableVersion("v2.10.0"); !ok || v[1] != 10 {
		t.Fatal(v)
	}
}
