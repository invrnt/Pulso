package main

import (
	"crypto/sha256"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"time"
)

var version = "dev"

const repository = "invrnt/Pulso"

func update(exe string, client *http.Client) error {
	if runtime.GOOS != "linux" || runtime.GOARCH != "amd64" {
		return fmt.Errorf("descarga la versión de tu plataforma en https://github.com/%s/releases/latest", repository)
	}
	res, err := client.Get("https://api.github.com/repos/" + repository + "/releases/latest")
	if err != nil {
		return err
	}
	defer res.Body.Close()
	if res.StatusCode != 200 {
		return fmt.Errorf("no se pudo consultar la última versión estable (%s)", res.Status)
	}
	var release struct {
		Tag    string `json:"tag_name"`
		Assets []struct {
			Name, Digest string
			URL          string `json:"browser_download_url"`
		}
	}
	if err = json.NewDecoder(io.LimitReader(res.Body, 2<<20)).Decode(&release); err != nil {
		return err
	}
	if release.Tag == version {
		fmt.Println("Pulso ya está actualizado:", version)
		return nil
	}
	for _, a := range release.Assets {
		if a.Name != "pulso-linux-amd64" {
			continue
		}
		if a.URL != "https://github.com/"+repository+"/releases/download/"+release.Tag+"/"+a.Name || !strings.HasPrefix(a.Digest, "sha256:") || len(a.Digest) != 71 {
			return fmt.Errorf("origen o huella de la versión no válidos")
		}
		r, e := client.Get(a.URL)
		if e != nil {
			return e
		}
		defer r.Body.Close()
		if r.StatusCode != 200 {
			return fmt.Errorf("descarga fallida (%s)", r.Status)
		}
		if err = replaceBinary(exe, r.Body, a.Digest); err != nil {
			return err
		}
		fmt.Println("Pulso actualizado a", release.Tag, "· Vuelve a abrir la aplicación.")
		return nil
	}
	return fmt.Errorf("la versión %s no incluye el ejecutable Linux x86_64", release.Tag)
}

func replaceBinary(exe string, body io.Reader, digest string) error {
	f, err := os.CreateTemp(filepath.Dir(exe), ".pulso-*")
	if err != nil {
		return err
	}
	defer os.Remove(f.Name())
	defer f.Close()
	h := sha256.New()
	n, err := io.Copy(io.MultiWriter(f, h), io.LimitReader(body, 64<<20))
	if err != nil {
		return err
	}
	if n == 0 || n >= 64<<20 || fmt.Sprintf("sha256:%x", h.Sum(nil)) != digest {
		return fmt.Errorf("descarga incompleta o SHA-256 incorrecto, se conserva la versión anterior")
	}
	if err = f.Chmod(0755); err != nil {
		return err
	}
	if err = f.Sync(); err != nil {
		return err
	}
	if err = f.Close(); err != nil {
		return err
	}
	return os.Rename(f.Name(), exe)
}
func handleCLI(exe string) bool {
	if len(os.Args) != 2 {
		return false
	}
	switch os.Args[1] {
	case "--version":
		fmt.Println("Pulso", version)
	case "--update":
		if err := update(exe, &http.Client{Timeout: 2 * time.Minute}); err != nil {
			fmt.Fprintln(os.Stderr, err)
			os.Exit(1)
		}
	default:
		return false
	}
	return true
}
