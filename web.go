package main

import (
	"bytes"
	"embed"
	"encoding/base64"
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
	// Bundle the font and its license in both network and offline editions.
	page = bytes.Replace(page, []byte("MANROPE_DATA"), []byte(base64.StdEncoding.EncodeToString(read("manrope.woff2"))), 1)
	page = bytes.Replace(page, []byte("</head>"), []byte("<!--\n"+string(read("OFL.txt"))+"\n-->\n</head>"), 1)
	scripts := [][]byte{read("state.js"), []byte("const spanish = " + string(read("es.json")))}
	for _, module := range []string{"language", "controls", "board", "editor", "audio", "session"} {
		scripts = append(scripts, read(module+".js"))
	}
	return bytes.Replace(page, []byte("/* APP */"), bytes.Join(scripts, []byte("\n;\n")), 1)
}
