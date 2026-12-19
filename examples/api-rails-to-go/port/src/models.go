package main

// The parts of `app/models` the API leans on: users and their states, the CanCan `Ability` (app/models/ability.rb),
// and the action_store `actions` (follow, like, favorite, block) with the counter columns they reset.

import (
	"fmt"
	"regexp"
	"strings"
)

const (
	stateMember     = 1
	stateVIP        = 3
	stateHR         = 4
	stateMaintainer = 90
	stateAdmin      = 99
)

func stateName(n int64) string {
	switch n {
	case -1:
		return "deleted"
	case 1:
		return "member"
	case 2:
		return "blocked"
	case 3:
		return "vip"
	case 4:
		return "hr"
	case 90:
		return "maintainer"
	case 99:
		return "admin"
	}
	return fmt.Sprint(n)
}

var loginFormat = regexp.MustCompile(`^[A-Za-z0-9\-_.]+$`)

func findUserByID(id int64) (*Obj, error) {
	return one("select * from users where id = $1", id)
}

// findUserByLogin is `User.find_by_login`: the exact login, then any case; nothing unless the slug has a login's
// characters.
func findUserByLogin(slug string) (*Obj, error) {
	if !loginFormat.MatchString(slug) {
		return nil, nil
	}
	u, err := one("select * from users where login = $1 limit 1", slug)
	if err != nil || u != nil {
		return u, err
	}
	return one("select * from users where lower(login) = $1 limit 1", strings.ToLower(slug))
}

func userState(u *Obj) int64 {
	if n, ok := u.I("state"); ok {
		return n
	}
	return stateMember
}

func isAdmin(u *Obj) bool {
	if userState(u) == stateAdmin {
		return true
	}
	e, ok := u.S("email")
	if !ok {
		return false
	}
	for _, a := range adminEmails() {
		if a == e {
			return true
		}
	}
	return false
}

// isNewbie is `User#newbie?` with the default `newbie_limit_time` of 0: never.
func isNewbie(_ *Obj) bool { return false }

func userLevel(u *Obj) string {
	if isNewbie(u) {
		return "newbie"
	}
	return stateName(userState(u))
}

func levelName(level string) any {
	switch level {
	case "deleted":
		return "Deleted"
	case "newbie":
		return "Newbi"
	case "member":
		return "Member"
	case "blocked":
		return "Banned"
	case "vip":
		return "VIP"
	case "hr":
		return "HR"
	case "maintainer":
		return "Maintainer"
	case "admin":
		return "Admin"
	}
	return nil
}

// subject is what the API asks the ability about.
type subject struct {
	kind   string // Topic, TopicClass, Reply, ReplyClass, User
	record *Obj
	closed bool // a reply's topic is closed
}

type role int

const (
	roleAnonymous role = iota
	roleAdmin
	roleMember
	roleVIP
	roleMaintainer
)

// roleOf is `Ability#initialize`: admin, member and hr, vip, maintainer; blocked, deleted or no user is anonymous.
func roleOf(u *Obj) role {
	if u == nil {
		return roleAnonymous
	}
	if isAdmin(u) {
		return roleAdmin
	}
	switch userState(u) {
	case stateMember, stateHR:
		return roleMember
	case stateVIP:
		return roleVIP
	case stateMaintainer:
		return roleMaintainer
	}
	return roleAnonymous
}

func in(s string, list ...string) bool {
	for _, x := range list {
		if x == s {
			return true
		}
	}
	return false
}

// can is `can?(action, subject)` with the original's rules; the later rule wins.
func can(u *Obj, action string, s subject) bool {
	r := roleOf(u)
	if r == roleAdmin {
		return true
	}
	readLike := []string{"read", "feed", "node", "favorite", "unfavorite", "follow", "unfollow"}
	if r == roleAnonymous {
		switch s.kind {
		case "TopicClass", "Topic":
			return in(action, "read", "feed", "node")
		case "Reply":
			return in(action, "read", "reply_to")
		}
		return false
	}
	switch s.kind {
	case "TopicClass":
		if r == roleMaintainer {
			return true
		}
		if action == "create" {
			return !isNewbie(u)
		}
		return in(action, readLike...)
	case "Topic":
		if r == roleMaintainer || in(action, readLike...) {
			return true
		}
		uid, _ := u.I("id")
		owner, ok := s.record.I("user_id")
		mine := ok && owner == uid
		switch action {
		case "update", "open", "close":
			return mine
		case "change_node":
			return mine && s.record.V("lock_node") == false
		case "destroy":
			n, ok := s.record.I("replies_count")
			return mine && ok && n == 0
		case "create":
			return !isNewbie(u)
		}
		return false
	case "ReplyClass":
		return r == roleMaintainer || action == "create" || in(action, "read", "reply_to", "update", "destroy")
	case "Reply":
		if r == roleMaintainer {
			return true
		}
		if in(action, "create", "update", "destroy") {
			if s.closed {
				return false
			}
			if action == "create" {
				return true
			}
			uid, _ := u.I("id")
			owner, ok := s.record.I("user_id")
			return ok && owner == uid
		}
		return in(action, "read", "reply_to")
	}
	return false
}

func findAction(userID int64, kind, target string, targetID int64) (*Obj, error) {
	return one("select * from actions where user_type = $1 and user_id = $2 and action_type = $3 and target_type = $4 and target_id = $5 limit 1",
		"User", userID, kind, target, targetID)
}

func actionTargetIDs(userID int64, kind, target string) ([]int64, error) {
	return idList("target_id", "select target_id from actions where user_type = $1 and user_id = $2 and action_type = $3 and target_type = $4 order by id",
		"User", userID, kind, target)
}

// actionDef is an action_store definition: the type, the target, and the counter columns it keeps.
type actionDef struct {
	kind, target, counter, userCounter string
}

var (
	followTopic   = actionDef{"follow", "Topic", "", ""}
	followUser    = actionDef{"follow", "User", "followers_count", "following_count"}
	likeTopic     = actionDef{"like", "Topic", "likes_count", ""}
	likeReply     = actionDef{"like", "Reply", "likes_count", ""}
	blockUser     = actionDef{"block", "User", "", ""}
	favoriteTopic = actionDef{"favorite", "Topic", "", ""}
)

func tableOf(target string) string {
	switch target {
	case "Topic":
		return "topics"
	case "Reply":
		return "replies"
	}
	return "users"
}

// updateAttribute is `update_attribute(column, value)`: nothing when the value is the same, otherwise the column and
// `updated_at`.
func updateAttribute(table string, id int64, column string, value int64) error {
	return exec(fmt.Sprintf("update %s set %s = $1, updated_at = $2 where id = $3 and %s is distinct from $1", table, column, column), value, now(), id)
}

// resetCounters is `reset_counter_cache`: count again, store it, only when the target still exists (Topic and Reply
// are soft deleted).
func resetCounters(d actionDef, targetID, userID int64) error {
	t := tableOf(d.target)
	if d.counter != "" {
		live := " and deleted_at is null"
		if d.target == "User" {
			live = ""
		}
		exists, err := one(fmt.Sprintf("select 1 as x from %s where id = $1%s", t, live), targetID)
		if err != nil {
			return err
		}
		if exists != nil {
			n, err := count("select count(*)::int as n from actions where action_type = $1 and target_type = $2 and target_id = $3", d.kind, d.target, targetID)
			if err != nil {
				return err
			}
			if err := updateAttribute(t, targetID, d.counter, n); err != nil {
				return err
			}
		}
	}
	if d.userCounter != "" {
		n, err := count("select count(*)::int as n from actions where action_type = $1 and target_type = $2 and user_type = $3 and user_id = $4", d.kind, d.target, "User", userID)
		if err != nil {
			return err
		}
		return updateAttribute("users", userID, d.userCounter, n)
	}
	return nil
}

func createAction(d actionDef, userID, targetID int64) error {
	a, err := findAction(userID, d.kind, d.target, targetID)
	if err != nil {
		return err
	}
	if a == nil {
		t := now()
		if err := exec("insert into actions (action_type, target_type, target_id, user_type, user_id, created_at, updated_at) values ($1, $2, $3, $4, $5, $6, $6)",
			d.kind, d.target, targetID, "User", userID, t); err != nil {
			return err
		}
	}
	return resetCounters(d, targetID, userID)
}

func destroyAction(d actionDef, userID, targetID int64) error {
	a, err := findAction(userID, d.kind, d.target, targetID)
	if err != nil || a == nil {
		return err
	}
	if err := exec("delete from actions where id = $1", a.IP("id")); err != nil {
		return err
	}
	return resetCounters(d, targetID, userID)
}
