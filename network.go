package main

import (
	"net"
	"regexp"
	"runtime"
	"sort"
	"strings"
)

type networkLink struct {
	URL, Device string
}

func priority(name string) int {
	name = strings.ToLower(name)
	for _, prefix := range []string{"docker", "br-", "veth", "virbr", "tun", "tap", "wg", "tailscale", "zt", "vbox", "vmnet", "vethernet", "vpn"} {
		if strings.HasPrefix(name, prefix) {
			return 3
		}
	}
	for _, prefix := range []string{"wl", "wi-fi", "wifi"} {
		if strings.HasPrefix(name, prefix) {
			return 0
		}
	}
	if strings.HasPrefix(name, "en") || strings.HasPrefix(name, "eth") {
		return 1
	}
	return 2
}
func networks() []networkLink {
	var links []networkLink
	devices, _ := net.Interfaces()
	for _, dev := range devices {
		if dev.Flags&net.FlagUp == 0 || dev.Flags&net.FlagLoopback != 0 {
			continue
		}
		addresses, _ := dev.Addrs()
		for _, addr := range addresses {
			if ip, ok := addr.(*net.IPNet); ok && ip.IP.To4() != nil && ip.IP.IsPrivate() {
				links = append(links, networkLink{"http://" + ip.IP.String() + ":8765/", dev.Name})
			}
		}
	}
	sort.SliceStable(links, func(i, j int) bool { return priority(links[i].Device) < priority(links[j].Device) })
	return links
}

// Ask the kernel which source address it would use. No datagram is sent.
func routeTo(phone string, links []networkLink) []networkLink {
	ip := net.ParseIP(phone)
	if ip.To4() == nil || !ip.IsPrivate() {
		return nil
	}
	c, err := net.DialUDP("udp4", nil, &net.UDPAddr{IP: ip, Port: 8765})
	if err != nil {
		return nil
	}
	defer c.Close()
	src := c.LocalAddr().(*net.UDPAddr).IP
	if src.Equal(ip) {
		return nil
	}
	for _, link := range links {
		if link.URL == "http://"+src.String()+":8765/" {
			return []networkLink{link}
		}
	}
	return nil
}

// Only display rules for an explicitly supplied phone. Never change the firewall.
func firewallHint(link networkLink, phone string) string {
	ip := net.ParseIP(phone)
	if runtime.GOOS != "linux" || ip.To4() == nil || !ip.IsPrivate() || !regexp.MustCompile("^[a-zA-Z0-9_][a-zA-Z0-9_.-]*$").MatchString(link.Device) {
		return ""
	}
	pc := strings.TrimSuffix(strings.TrimPrefix(link.URL, "http://"), ":8765/")
	if !net.ParseIP(pc).IsPrivate() {
		return ""
	}
	rule := "allow in on " + link.Device + " from " + ip.String() + " to " + pc + " port 8765 proto tcp"
	return "\nsudo ufw " + rule + "\nsudo ufw delete " + rule
}
