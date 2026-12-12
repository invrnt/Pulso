package main

import (
	"bytes"
	"encoding/json"
	"regexp"
	"testing"
)

func TestEmbeddedPanel(t *testing.T) {
	if !bytes.Contains(panel, []byte(`id="bundle" type="application/json">null</script>`)) || bytes.Contains(panel, []byte("/* APP */")) {
		t.Fatal("offline export template missing")
	}
	var spanish map[string]string
	data, err := assets.ReadFile("web/es.json")
	if err != nil || json.Unmarshal(data, &spanish) != nil {
		t.Fatal("invalid translation catalog")
	}
	messages := regexp.MustCompile(`(?:data-(?:i18n|label)=|translate\(\s*)"([^"]+)"`)
	for _, match := range messages.FindAllSubmatch(panel, -1) {
		if spanish[string(match[1])] == "" {
			t.Errorf("missing Spanish translation for %q", match[1])
		}
	}
}
