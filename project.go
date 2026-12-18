package main

import (
	"encoding/base64"
	"fmt"
	"os"
	"path/filepath"
	"strings"
)

const limit = 64 << 20

type Pad struct {
	Cue                                 int     `json:",omitempty"`
	Duration                            float64 `json:",omitempty"`
	Name, Icon, Color, Key, Mode, Audio string
	Volume, In, Out                     float64
	Loop                                bool
}
type Bank struct {
	Name string
	Pads []*Pad
}
type Project struct {
	Banks  []Bank
	Master float64
	Mix    bool
}

func valid(p Project) bool {
	if len(p.Banks) < 1 || len(p.Banks) > 32 || p.Master < 0 || p.Master > 100 {
		return false
	}
	for _, b := range p.Banks {
		if len(b.Pads) < 1 || len(b.Pads) > 120 {
			return false
		}
		for _, a := range b.Pads {
			if a == nil {
				continue
			}
			if a.Volume < 0 || a.Volume > 100 || a.In < 0 || a.Out < 0 || a.In > 30 || a.Out > 30 || (!strings.HasPrefix(a.Audio, "data:audio/wav;base64,") && !strings.HasPrefix(a.Audio, "data:audio/mpeg;base64,")) {
				return false
			}
		}
	}
	return true
}
func initial(files []string) (Project, error) {
	p := Project{Master: 100}
	for i, f := range files {
		if i%30 == 0 {
			p.Banks = append(p.Banks, Bank{fmt.Sprintf("Palette %d", i/30+1), make([]*Pad, 30)})
		}
		raw, e := os.ReadFile(f)
		if e != nil {
			return Project{}, e
		}
		ext := filepath.Ext(f)
		mime := "wav"
		if strings.EqualFold(ext, ".mp3") {
			mime = "mpeg"
		}
		p.Banks[i/30].Pads[i%30] = &Pad{Name: strings.TrimSuffix(filepath.Base(f), ext), Volume: 100, Icon: "▶", Mode: "auto", Audio: "data:audio/" + mime + ";base64," + base64.StdEncoding.EncodeToString(raw)}
	}
	if len(files) == 0 {
		p.Banks = []Bank{{"Palette 1", make([]*Pad, 30)}}
	}
	return p, nil
}
