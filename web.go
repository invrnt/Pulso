package main

import (
	"bytes"
	"embed"
)

//go:embed web/*
var assets embed.FS
var panel = assemblePanel()

// Use the same self-contained page for the server and offline exports.
// Keep state first and session last. The latter starts the application.
func assemblePanel() []byte {
	read := func(name string) []byte {
		data, err := assets.ReadFile("web/" + name)
		if err != nil {
			panic(err)
		}
		return data
	}
	page := bytes.Replace(read("index.html"), []byte("/* STYLES */"), read("style.css"), 1)
	scripts := [][]byte{read("state.js"), []byte("const spanish = " + string(read("es.json")))}
	for _, module := range []string{"language", "board", "editor", "audio", "session"} {
		scripts = append(scripts, read(module+".js"))
	}
	return bytes.Replace(page, []byte("/* APP */"), bytes.Join(scripts, []byte("\n;\n")), 1)
}
