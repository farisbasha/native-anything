//! `JSON.parse` with V8's error messages (Node 22). The original answers a body it cannot parse with a 500 whose
//! body is this message, so the port must produce the same text. Positions are UTF-16 offsets, as in V8.
//! Iterative (an explicit stack), so a deeply nested body cannot overflow the thread stack.

use crate::js::num_value;
use serde_json::{Map, Value};

const MAX_CONTEXT: usize = 10;

struct P {
    s: Vec<u16>,
    i: usize,
}

enum Frame {
    Arr(Vec<Value>),
    Obj(Map<String, Value>, String),
}

pub fn parse(src: &str) -> Result<Value, String> {
    let mut p = P { s: src.encode_utf16().collect(), i: 0 };
    p.run()
}

impl P {
    fn peek(&self) -> Option<u16> {
        self.s.get(self.i).copied()
    }
    fn ws(&mut self) {
        while matches!(self.peek(), Some(0x20 | 0x09 | 0x0a | 0x0d)) {
            self.i += 1;
        }
    }
    fn at(&self, msg: &str, pos: usize) -> String {
        let msg = if msg.ends_with("after JSON") { msg.to_string() } else { format!("{msg} in JSON") };
        let (mut line, mut col) = (1, 1);
        for &c in &self.s[..pos.min(self.s.len())] {
            if c == 0x0a {
                line += 1;
                col = 1;
            } else {
                col += 1;
            }
        }
        format!("{msg} at position {pos} (line {line} column {col})")
    }
    fn eos(&self) -> String {
        "Unexpected end of JSON input".into()
    }
    /// The generic "Unexpected token" message, with V8's context rules.
    fn unexpected(&self, pos: usize) -> String {
        if pos >= self.s.len() {
            return self.eos();
        }
        let tok = String::from_utf16_lossy(&self.s[pos..pos + 1]);
        let len = self.s.len();
        let sub = |a: usize, b: usize| String::from_utf16_lossy(&self.s[a..b.min(len)]);
        if len < MAX_CONTEXT * 2 + 1 {
            format!("Unexpected token '{tok}', \"{}\" is not valid JSON", sub(0, len))
        } else if pos < MAX_CONTEXT {
            format!("Unexpected token '{tok}', \"{}\"... is not valid JSON", sub(0, pos + MAX_CONTEXT))
        } else if pos < len - MAX_CONTEXT {
            format!(
                "Unexpected token '{tok}', ...\"{}\"... is not valid JSON",
                sub(pos - MAX_CONTEXT, pos + MAX_CONTEXT)
            )
        } else {
            format!("Unexpected token '{tok}', ...\"{}\" is not valid JSON", sub(pos - MAX_CONTEXT, len))
        }
    }

    fn run(&mut self) -> Result<Value, String> {
        let mut stack: Vec<Frame> = Vec::new();
        'value: loop {
            self.ws();
            let mut v = match self.peek() {
                None => return Err(self.eos()),
                Some(0x7b) => {
                    self.i += 1;
                    self.ws();
                    if self.peek() == Some(0x7d) {
                        self.i += 1;
                        Value::Object(Map::new())
                    } else {
                        if self.peek() != Some(0x22) {
                            return Err(self.at("Expected property name or '}'", self.i));
                        }
                        let k = self.key()?;
                        stack.push(Frame::Obj(Map::new(), k));
                        continue 'value;
                    }
                }
                Some(0x5b) => {
                    self.i += 1;
                    self.ws();
                    if self.peek() == Some(0x5d) {
                        self.i += 1;
                        Value::Array(Vec::new())
                    } else {
                        stack.push(Frame::Arr(Vec::new()));
                        continue 'value;
                    }
                }
                Some(0x22) => Value::String(self.string()?),
                Some(0x74) => self.literal("true", Value::Bool(true))?,
                Some(0x66) => self.literal("false", Value::Bool(false))?,
                Some(0x6e) => self.literal("null", Value::Null)?,
                Some(c) if c == 0x2d || (0x30..=0x39).contains(&c) => self.number()?,
                Some(_) => return Err(self.unexpected(self.i)),
            };
            // fold the finished value into its parents
            loop {
                match stack.last_mut() {
                    None => {
                        self.ws();
                        if self.i < self.s.len() {
                            return Err(self.at("Unexpected non-whitespace character after JSON", self.i));
                        }
                        return Ok(v);
                    }
                    Some(Frame::Arr(a)) => {
                        a.push(v);
                        self.ws();
                        match self.peek() {
                            Some(0x2c) => {
                                self.i += 1;
                                continue 'value;
                            }
                            Some(0x5d) => {
                                self.i += 1;
                                let Some(Frame::Arr(a)) = stack.pop() else { unreachable!() };
                                v = Value::Array(a);
                            }
                            _ => return Err(self.at("Expected ',' or ']' after array element", self.i)),
                        }
                    }
                    Some(Frame::Obj(m, k)) => {
                        m.insert(std::mem::take(k), v);
                        self.ws();
                        match self.peek() {
                            Some(0x2c) => {
                                self.i += 1;
                                self.ws();
                                if self.peek() != Some(0x22) {
                                    return Err(self.at("Expected double-quoted property name", self.i));
                                }
                                let nk = self.key()?;
                                if let Some(Frame::Obj(_, k)) = stack.last_mut() {
                                    *k = nk;
                                }
                                continue 'value;
                            }
                            Some(0x7d) => {
                                self.i += 1;
                                let Some(Frame::Obj(m, _)) = stack.pop() else { unreachable!() };
                                v = Value::Object(m);
                            }
                            _ => return Err(self.at("Expected ',' or '}' after property value", self.i)),
                        }
                    }
                }
            }
        }
    }

    /// A property name and the colon after it.
    fn key(&mut self) -> Result<String, String> {
        let k = self.string()?;
        self.ws();
        if self.peek() != Some(0x3a) {
            return Err(self.at("Expected ':' after property name", self.i));
        }
        self.i += 1;
        Ok(k)
    }

    fn literal(&mut self, word: &str, v: Value) -> Result<Value, String> {
        for (n, c) in word.encode_utf16().enumerate().skip(1) {
            match self.s.get(self.i + n) {
                None => return Err(self.eos()),
                Some(&x) if x != c => return Err(self.unexpected(self.i + n)),
                _ => {}
            }
        }
        self.i += word.len();
        Ok(v)
    }

    fn string(&mut self) -> Result<String, String> {
        self.i += 1; // opening quote
        let mut out: Vec<u16> = Vec::new();
        loop {
            let Some(c) = self.peek() else {
                return Err(self.at("Unterminated string", self.i));
            };
            match c {
                0x22 => {
                    self.i += 1;
                    return Ok(String::from_utf16_lossy(&out));
                }
                0x5c => {
                    self.i += 1;
                    let Some(e) = self.peek() else {
                        return Err(self.at("Unterminated string", self.i));
                    };
                    let simple = match e {
                        0x22 => Some(0x22),
                        0x5c => Some(0x5c),
                        0x2f => Some(0x2f),
                        0x62 => Some(0x08),
                        0x66 => Some(0x0c),
                        0x6e => Some(0x0a),
                        0x72 => Some(0x0d),
                        0x74 => Some(0x09),
                        _ => None,
                    };
                    if let Some(x) = simple {
                        out.push(x);
                        self.i += 1;
                    } else if e == 0x75 {
                        self.i += 1;
                        let mut v: u16 = 0;
                        for _ in 0..4 {
                            match self.peek().and_then(|h| char::from_u32(h as u32)).and_then(|h| h.to_digit(16)) {
                                Some(d) => {
                                    v = v * 16 + d as u16;
                                    self.i += 1;
                                }
                                None => return Err(self.at("Bad Unicode escape", self.i)),
                            }
                        }
                        out.push(v);
                    } else {
                        return Err(self.at("Bad escaped character", self.i));
                    }
                }
                c if c < 0x20 => return Err(self.at("Bad control character in string literal", self.i)),
                c => {
                    out.push(c);
                    self.i += 1;
                }
            }
        }
    }

    fn digits(&mut self) -> usize {
        let s = self.i;
        while matches!(self.peek(), Some(0x30..=0x39)) {
            self.i += 1;
        }
        self.i - s
    }

    fn number(&mut self) -> Result<Value, String> {
        let start = self.i;
        if self.peek() == Some(0x2d) {
            self.i += 1;
            if !matches!(self.peek(), Some(0x30..=0x39)) {
                return Err(self.at("No number after minus sign", self.i));
            }
        }
        if self.peek() == Some(0x30) {
            self.i += 1;
            if matches!(self.peek(), Some(0x30..=0x39)) {
                return Err(self.at("Unexpected number", self.i));
            }
        } else {
            self.digits();
        }
        if self.peek() == Some(0x2e) {
            self.i += 1;
            if self.digits() == 0 {
                return Err(self.at("Unterminated fractional number", self.i));
            }
        }
        if matches!(self.peek(), Some(0x65 | 0x45)) {
            self.i += 1;
            if matches!(self.peek(), Some(0x2b | 0x2d)) {
                self.i += 1;
            }
            if self.digits() == 0 {
                return Err(self.at("Exponent part is missing a number", self.i));
            }
        }
        let text = String::from_utf16_lossy(&self.s[start..self.i]);
        Ok(num_value(text.parse::<f64>().unwrap_or(f64::NAN)))
    }
}

#[cfg(test)]
mod tests {
    use super::parse;
    #[test]
    fn messages_seen_in_the_original() {
        assert_eq!(parse("{not json").unwrap_err(), "Expected property name or '}' in JSON at position 1 (line 1 column 2)");
        assert_eq!(parse("").unwrap_err(), "Unexpected end of JSON input");
        assert_eq!(parse("[1,]").unwrap_err(), "Unexpected token ']', \"[1,]\" is not valid JSON");
        assert_eq!(parse("{\"a\":1").unwrap_err(), "Expected ',' or '}' after property value in JSON at position 6 (line 1 column 7)");
        assert_eq!(parse("{\"a\":1} x").unwrap_err(), "Unexpected non-whitespace character after JSON at position 8 (line 1 column 9)");
        assert_eq!(parse(" {\"user\":{\"a\":[1,2,{\"b\":null}]}} ").unwrap()["user"]["a"][2]["b"], serde_json::Value::Null);
        let table: serde_json::Value = serde_json::from_str(include_str!("testdata/v8json-cases.json")).unwrap();
        for c in table["cases"].as_array().unwrap() {
            let (input, want) = (c[0].as_str().unwrap(), &c[1]);
            match (parse(input), want.get("err")) {
                (Err(got), Some(w)) => assert_eq!(got, w.as_str().unwrap(), "input {input:?}"),
                (Ok(got), None) => match serde_json::from_str::<serde_json::Value>(want["ok"].as_str().unwrap()) {
                    Ok(w) => assert_eq!(w.to_string(), got.to_string(), "input {input:?}"),
                    // a lone surrogate: JS keeps it, a Rust String cannot (the port writes U+FFFD; a known limit)
                    Err(_) => assert!(got.to_string().contains('\u{fffd}'), "input {input:?}"),
                },
                (got, _) => panic!("input {input:?}: got {got:?}, Node gave {want}"),
            }
        }
        // 100 kB of "[" parses (no recursion in the parser); dropping the value recurses, which is why the server's
        // worker threads have a 64 MB stack: run it the same way here
        std::thread::Builder::new()
            .stack_size(64 * 1024 * 1024)
            .spawn(|| assert!(parse(&("[".repeat(51_200) + &"]".repeat(51_200))).is_ok()))
            .unwrap()
            .join()
            .unwrap();
    }
}
