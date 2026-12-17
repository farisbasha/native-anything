package main

import (
	"bufio"
	"bytes"
	"net"
	"strconv"
	"strings"
)

// Go's net/http refuses a request target with a malformed percent escape (`/api/articles/%E0%A4%A`) with its own
// 400 before any handler runs; Express routes it and fails while decoding the parameter (a 500 with
// "Failed to decode param"). rawTargetListener keeps Express's behaviour: on each connection it reads the head of every
// request, turns a malformed `%` of the request target into `%25`, and passes the target as sent in the header
// `Rwa-Raw-Target` (a client's own header of that name is dropped). Bodies pass through untouched; a chunked request
// ends the rewriting for its connection.

const rawTargetHeader = "Rwa-Raw-Target"

type rawTargetListener struct{ net.Listener }

func (l rawTargetListener) Accept() (net.Conn, error) {
	c, err := l.Listener.Accept()
	if err != nil {
		return nil, err
	}
	return &rawTargetConn{Conn: c, in: bufio.NewReader(c)}, nil
}

type rawTargetConn struct {
	net.Conn
	in          *bufio.Reader
	out         bytes.Buffer
	body        int64
	passthrough bool
}

func (c *rawTargetConn) Read(p []byte) (int, error) {
	if c.out.Len() > 0 {
		return c.out.Read(p)
	}
	if c.passthrough {
		return c.in.Read(p)
	}
	if c.body > 0 {
		n, err := c.in.Read(p[:min(int64(len(p)), c.body)])
		c.body -= int64(n)
		return n, err
	}
	var lines [][]byte
	for {
		line, err := c.in.ReadBytes('\n')
		if len(line) > 0 && !(len(lines) == 0 && len(bytes.TrimSpace(line)) == 0) {
			lines = append(lines, line)
		}
		if err != nil {
			if len(lines) == 0 {
				return 0, err
			}
			c.passthrough = true
			break
		}
		if len(lines) > 0 && len(bytes.TrimRight(line, "\r\n")) == 0 {
			break
		}
	}
	if len(lines) > 0 {
		c.rewrite(lines)
	}
	return c.out.Read(p)
}

func (c *rawTargetConn) rewrite(lines [][]byte) {
	parts := strings.SplitN(string(lines[0]), " ", 3)
	if len(parts) == 3 && hasBadEscape(parts[1]) {
		c.out.WriteString(parts[0] + " " + fixEscapes(parts[1]) + " " + parts[2])
		c.out.WriteString(rawTargetHeader + ": " + parts[1] + "\r\n")
	} else {
		c.out.Write(lines[0])
	}
	for _, l := range lines[1:] {
		name, value, _ := strings.Cut(string(l), ":")
		switch strings.ToLower(strings.TrimSpace(name)) {
		case strings.ToLower(rawTargetHeader):
			continue
		case "content-length":
			if n, err := strconv.ParseInt(strings.TrimSpace(value), 10, 64); err == nil {
				c.body = n
			}
		case "transfer-encoding":
			c.passthrough = true
		}
		c.out.Write(l)
	}
}

func isHexDigit(b byte) bool { return digitValue(b) < 16 }

func hasBadEscape(s string) bool {
	for i := 0; i < len(s); i++ {
		if s[i] == '%' && (i+2 >= len(s) || !isHexDigit(s[i+1]) || !isHexDigit(s[i+2])) {
			return true
		}
	}
	return false
}

func fixEscapes(s string) string {
	var b strings.Builder
	for i := 0; i < len(s); i++ {
		if s[i] == '%' && (i+2 >= len(s) || !isHexDigit(s[i+1]) || !isHexDigit(s[i+2])) {
			b.WriteString("%25")
			continue
		}
		b.WriteByte(s[i])
	}
	return b.String()
}
