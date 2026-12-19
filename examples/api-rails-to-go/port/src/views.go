package main

// app/views/api/v3/**/*.jbuilder, key for key, with `json.cache!` where the original caches: the abilities and the
// e-mail of a user sit inside the cached fragment, as in the original; a topic's `hits` and abilities are outside it
// (rules render.01 and render.02).

import (
	"strconv"
	"strings"
)

// setPresent writes a key only when there is a value: `json.user do ... end` with a nil user writes no key.
func setPresent(o *Obj, k string, v *Obj) {
	if v != nil {
		o.Set(k, v)
	}
}

func findTopic(id any) (*Obj, error) {
	if id == nil {
		return nil, nil
	}
	return one("select * from topics where id = $1 and deleted_at is null", id)
}

func findReply(id any) (*Obj, error) {
	if id == nil {
		return nil, nil
	}
	return one("select * from replies where id = $1 and deleted_at is null", id)
}

// topicClosed is `topic: { closed?: true }` of the ability rule: the reply's topic through the default scope.
func topicClosed(reply *Obj) (bool, error) {
	t, err := one("select closed_at from topics where id = $1 and deleted_at is null", reply.IP("topic_id"))
	return t != nil && !t.Null("closed_at"), err
}

// abilities is `_abilities.json.jbuilder`.
func abilities(me *Obj, k string, record *Obj) (*Obj, error) {
	o := NewObj()
	switch k {
	case "Topic":
		s := subject{kind: "Topic", record: record}
		for _, a := range []string{"update", "destroy", "ban", "normal", "excellent", "unexcellent", "close", "open"} {
			o.Set(a, can(me, a, s))
		}
	case "Reply":
		closed, err := topicClosed(record)
		if err != nil {
			return nil, err
		}
		s := subject{kind: "Reply", record: record, closed: closed}
		o.Set("update", can(me, "update", s))
		o.Set("destroy", can(me, "destroy", s))
	default:
		o.Set("update", can(me, "update", subject{kind: "User"}))
		o.Set("destroy", can(me, "destroy", subject{kind: "User"}))
	}
	return o, nil
}

func favoritesCount(userID int64) (int64, error) {
	return count("select count(*)::int as n from actions where action_type = 'favorite' and target_type = 'Topic' and user_type = 'User' and user_id = $1", userID)
}

// letterAvatarURL is `User#letter_avatar_url`: the first letter or digit of the login.
func letterAvatarURL(user *Obj) any {
	login, ok := user.S("login")
	if !ok {
		return nil
	}
	ch := "-"
	for _, r := range login {
		if r < 128 && (r >= 'a' && r <= 'z' || r >= 'A' && r <= 'Z' || r >= '0' && r <= '9') {
			ch = strings.ToLower(string(r))
			break
		}
	}
	return baseURL() + "/system/letter_avatars/" + ch + ".png"
}

func flagsOf(detail bool) string {
	if detail {
		return "detail"
	}
	return ""
}

// userJSON is `_user.json.jbuilder`.
func userJSON(me, user *Obj, detail bool) (*Obj, error) {
	if user == nil {
		return nil, nil
	}
	id, _ := user.I("id")
	flags := flagsOf(detail)
	version, hit := fragmentGet("v1.1/user", id, flags, user.V("updated_at"))
	if hit != nil {
		return hit, nil
	}
	o := NewObj()
	o.Set("id", id)
	o.Set("login", user.V("login"))
	o.Set("name", user.V("name"))
	if user.Null("avatar") {
		o.Set("avatar_url", letterAvatarURL(user))
	} else {
		o.Set("avatar_url", nil)
	}
	if detail {
		for _, k := range []string{"location", "company", "twitter", "website", "tagline", "github"} {
			o.Set(k, user.V(k))
		}
		o.Set("created_at", jsonTime(user.V("created_at")))
		for _, k := range []string{"topics_count", "replies_count", "following_count", "followers_count"} {
			o.Set(k, user.V(k))
		}
		n, err := favoritesCount(id)
		if err != nil {
			return nil, err
		}
		o.Set("favorites_count", n)
		level := userLevel(user)
		o.Set("level", level)
		o.Set("level_name", levelName(level))
		myID, _ := me.I("id")
		own := me != nil && myID == id
		if own || user.V("email_public") == true {
			o.Set("email", user.V("email"))
		} else {
			o.Set("email", "")
		}
		o.Set("bio", "")
	}
	ab, err := abilities(me, "User", user)
	if err != nil {
		return nil, err
	}
	o.Set("abilities", ab)
	fragmentPut("v1.1/user", id, flags, version, o)
	return o, nil
}

func userOf(id any) (*Obj, error) {
	n, ok := id.(int64)
	if !ok {
		return nil, nil
	}
	return findUserByID(n)
}

func gradeName(g any) any {
	switch g {
	case int64(-1):
		return "ban"
	case int64(0):
		return "normal"
	case int64(1):
		return "excellent"
	}
	return nil
}

// topicJSON is `_topic.json.jbuilder` (`detail` adds body and body_html).
func topicJSON(me, topic *Obj, detail bool) (*Obj, error) {
	if topic == nil {
		return nil, nil
	}
	id, _ := topic.I("id")
	flags := flagsOf(detail)
	version, o := fragmentGet("v1.1/topic", id, flags, topic.V("updated_at"))
	if o == nil {
		var nodeName any
		node, err := one("select name from nodes where id = $1", topic.IP("node_id"))
		if err != nil {
			return nil, err
		}
		if node != nil {
			nodeName = node.V("name")
		}
		o = NewObj()
		o.Set("id", id)
		o.Set("title", topic.V("title"))
		o.Set("created_at", jsonTime(topic.V("created_at")))
		o.Set("updated_at", jsonTime(topic.V("updated_at")))
		o.Set("replied_at", jsonTime(topic.V("replied_at")))
		o.Set("replies_count", topic.V("replies_count"))
		o.Set("node_id", topic.V("node_id"))
		o.Set("node_name", nodeName)
		o.Set("last_reply_user_id", topic.V("last_reply_user_id"))
		o.Set("last_reply_user_login", topic.V("last_reply_user_login"))
		o.Set("grade", gradeName(topic.V("grade")))
		o.Set("likes_count", topic.V("likes_count"))
		o.Set("suggested_at", jsonTime(topic.V("suggested_at")))
		o.Set("closed_at", jsonTime(topic.V("closed_at")))
		o.Set("deleted", !topic.Null("deleted_at"))
		u, err := userOf(topic.V("user_id"))
		if err != nil {
			return nil, err
		}
		uj, err := userJSON(me, u, false)
		if err != nil {
			return nil, err
		}
		setPresent(o, "user", uj)
		excellent := int64(0)
		if g, _ := topic.I("grade"); g == 1 && topic.V("grade") != nil {
			excellent = 1
		}
		o.Set("excellent", excellent)
		if detail {
			o.Set("body", topic.V("body"))
			o.Set("body_html", markdown(topic.V("body")))
		}
		fragmentPut("v1.1/topic", id, flags, version, o)
	}
	o.Set("hits", int64(0))
	ab, err := abilities(me, "Topic", topic)
	if err != nil {
		return nil, err
	}
	o.Set("abilities", ab)
	return o, nil
}

// replyJSON is `_reply.json.jbuilder`.
func replyJSON(me, reply *Obj, detail bool) (*Obj, error) {
	if reply == nil {
		return nil, nil
	}
	id, _ := reply.I("id")
	flags := flagsOf(detail)
	version, o := fragmentGet("v1.2/reply", id, flags, reply.V("updated_at"))
	if o == nil {
		o = NewObj()
		o.Set("id", id)
		o.Set("body_html", markdown(reply.V("body")))
		o.Set("body", reply.V("body"))
		o.Set("topic_id", reply.V("topic_id"))
		o.Set("created_at", jsonTime(reply.V("created_at")))
		o.Set("updated_at", jsonTime(reply.V("updated_at")))
		o.Set("likes_count", reply.V("likes_count"))
		o.Set("action", reply.V("action"))
		o.Set("target_type", reply.V("target_type"))
		o.Set("deleted", !reply.Null("deleted_at"))
		u, err := userOf(reply.V("user_id"))
		if err != nil {
			return nil, err
		}
		uj, err := userJSON(me, u, false)
		if err != nil {
			return nil, err
		}
		setPresent(o, "user", uj)
		if detail {
			t, err := findTopic(reply.IP("topic_id"))
			if err != nil {
				return nil, err
			}
			if t != nil {
				o.Set("topic_title", t.V("title"))
			} else {
				o.Set("topic_title", nil)
			}
		}
		fragmentPut("v1.2/reply", id, flags, version, o)
	}
	if a, _ := reply.S("action"); a == "mention" {
		var target any
		if s, ok := reply.S("target_id"); ok {
			if n, err := strconv.ParseInt(s, 10, 64); err == nil {
				target = n
			}
		}
		var topic *Obj
		var err error
		if tt, _ := reply.S("target_type"); tt == "Topic" {
			topic, err = findTopic(target)
		} else {
			var r *Obj
			if r, err = findReply(target); err == nil && r != nil {
				topic, err = findTopic(r.IP("topic_id"))
			}
		}
		if err != nil {
			return nil, err
		}
		tj, err := topicJSON(me, topic, false)
		if err != nil {
			return nil, err
		}
		setPresent(o, "mention_topic", tj)
	}
	ab, err := abilities(me, "Reply", reply)
	if err != nil {
		return nil, err
	}
	o.Set("abilities", ab)
	return o, nil
}

// nodeJSON is `_node.json.jbuilder`.
func nodeJSON(node *Obj) *Obj {
	id, _ := node.I("id")
	version, hit := fragmentGet("v2/node", id, "", node.V("updated_at"))
	if hit != nil {
		return hit
	}
	v := O("id", id, "name", node.V("name"), "topics_count", node.V("topics_count"), "summary", node.V("summary"),
		"sort", node.V("sort"), "updated_at", jsonTime(node.V("updated_at")), "section_id", int64(1), "section_name", "Nodes")
	fragmentPut("v2/node", id, "", version, v)
	return v
}

// classify is `"topic_reply".classify`.
func classify(s string) string {
	parts := strings.Split(s, "_")
	for i, w := range parts {
		if w != "" {
			parts[i] = strings.ToUpper(w[:1]) + w[1:]
		}
	}
	return strings.Join(parts, "")
}

// notificationJSON is `_notification.json.jbuilder`.
func notificationJSON(me, n *Obj) (*Obj, error) {
	id, _ := n.I("id")
	version, hit := fragmentGet("v2/notification", id, "", n.V("updated_at"))
	if hit != nil {
		return hit, nil
	}
	kind, _ := n.S("notify_type")
	ttype, _ := n.S("target_type")
	stype, _ := n.S("second_target_type")
	o := NewObj()
	o.Set("id", id)
	o.Set("created_at", jsonTime(n.V("created_at")))
	o.Set("updated_at", jsonTime(n.V("updated_at")))
	o.Set("type", classify(kind))
	o.Set("read", !n.Null("read_at"))
	actor, err := userOf(n.V("actor_id"))
	if err != nil {
		return nil, err
	}
	aj, err := userJSON(me, actor, false)
	if err != nil {
		return nil, err
	}
	setPresent(o, "actor", aj)
	var target, second *Obj
	switch ttype {
	case "Topic":
		target, err = findTopic(n.IP("target_id"))
	case "Reply":
		target, err = findReply(n.IP("target_id"))
	}
	if err != nil {
		return nil, err
	}
	switch stype {
	case "Topic":
		second, err = findTopic(n.IP("second_target_id"))
	case "Node":
		second, err = one("select * from nodes where id = $1", n.IP("second_target_id"))
	}
	if err != nil {
		return nil, err
	}
	if kind != "mention" {
		o.Set("mention_type", nil)
		o.Set("mention", nil)
	} else {
		if n.Null("target_type") {
			o.Set("mention_type", nil)
		} else {
			o.Set("mention_type", ttype)
		}
		var m *Obj
		switch ttype {
		case "Topic":
			m, err = topicJSON(me, target, false)
		case "Reply":
			m, err = replyJSON(me, target, false)
		}
		if err != nil {
			return nil, err
		}
		setPresent(o, "mention", m)
	}
	var topic *Obj
	switch kind {
	case "topic", "node_changed":
		topic, err = topicJSON(me, target, false)
	case "topic_reply":
		topic, err = topicJSON(me, second, false)
	case "mention":
		switch ttype {
		case "Topic":
			topic, err = topicJSON(me, target, false)
		case "Reply":
			topic, err = topicJSON(me, second, false)
		}
	}
	if err != nil {
		return nil, err
	}
	setPresent(o, "topic", topic)
	if kind == "topic_reply" {
		r, err := replyJSON(me, target, false)
		if err != nil {
			return nil, err
		}
		setPresent(o, "reply", r)
	}
	if kind == "node_changed" && second != nil {
		o.Set("node", nodeJSON(second))
	}
	fragmentPut("v2/notification", id, "", version, o)
	return o, nil
}
