package main

import (
	"log"
	"os"
	"os/exec"
)

func openPanel(url string) {
	if os.Getenv("PULSO_NO_OPEN") == "1" {
		return
	}
	go func() {
		if err := exec.Command("xdg-open", url).Run(); err != nil {
			log.Printf("No se pudo abrir el navegador (%v). Copia la dirección PC en tu navegador.", err)
		}
	}()
}
