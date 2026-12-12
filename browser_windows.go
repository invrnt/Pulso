package main

import "os/exec"

func openPanel(url string) { exec.Command("rundll32.exe", "url.dll,FileProtocolHandler", url).Start() }
