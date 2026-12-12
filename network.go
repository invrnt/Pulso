package main

import (
	"net"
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
			return 2
		}
	}
	for _, prefix := range []string{"wl", "en", "eth", "wi-fi", "wlan"} {
		if strings.HasPrefix(name, prefix) {
			return 0
		}
	}
	return 1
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
