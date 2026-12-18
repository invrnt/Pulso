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
	"strconv"
	"strings"
	"time"
)

var version = "dev"

const repository = "invrnt/Pulso"

func stableVersion(tag string) (v [3]uint64, ok bool) {
	parts := strings.Split(strings.TrimPrefix(tag, "v"), ".")
	if !strings.HasPrefix(tag, "v") || len(parts) != 3 {
		return v, false
	}
	for i, s := range parts {
		n, err := strconv.ParseUint(s, 10, 32)
		if err != nil || strconv.FormatUint(n, 10) != s {
			return v, false
		}
		v[i] = n
	}
	return v, true
}

func update(exe string, client *http.Client) error {
	if runtime.GOOS != "linux" || runtime.GOARCH != "amd64" {
		return fmt.Errorf("download your platform package at https://github.com/%s/releases/latest", repository)
	}
	res, err := client.Get("https://api.github.com/repos/" + repository + "/releases/latest")
	if err != nil {
		return err
	}
	defer res.Body.Close()
	if res.StatusCode != 200 {
		return fmt.Errorf("could not check the latest stable release (%s)", res.Status)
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
	next, ok := stableVersion(release.Tag)
	if !ok {
		return fmt.Errorf("invalid stable release tag")
	}
	current, stable := stableVersion(version)
	if stable {
		for i, n := range next {
			if n < current[i] {
				return fmt.Errorf("refusing downgrade from %s to %s", version, release.Tag)
			}
			if n > current[i] {
				break
			}
		}
	}
	if release.Tag == version {
		fmt.Println("Pulso is up to date:", version)
		return nil
	}
	for _, a := range release.Assets {
		if a.Name != "pulso-linux-amd64" {
			continue
		}
		if a.URL != "https://github.com/"+repository+"/releases/download/"+release.Tag+"/"+a.Name || !strings.HasPrefix(a.Digest, "sha256:") || len(a.Digest) != 71 {
			return fmt.Errorf("invalid release source or checksum")
		}
		r, e := client.Get(a.URL)
		if e != nil {
			return e
		}
		defer r.Body.Close()
		if r.StatusCode != 200 {
			return fmt.Errorf("download failed (%s)", r.Status)
		}
		if err = replaceBinary(exe, r.Body, a.Digest); err != nil {
			return err
		}
		fmt.Println("Pulso updated to", release.Tag, "· Restart Pulso.")
		return nil
	}
	return fmt.Errorf("release %s has no Linux x86_64 executable", release.Tag)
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
		return fmt.Errorf("download incomplete or SHA-256 mismatch. Kept the previous version")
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
	case "update", "--update":
		if err := update(exe, &http.Client{Timeout: 2 * time.Minute}); err != nil {
			fmt.Fprintln(os.Stderr, err)
			os.Exit(1)
		}
	default:
		return false
	}
	return true
}
