package main

// Api::V3 controllers: one handler per action, with the filters in the original's order, and the route table as
// `rails routes` lists it; a route whose action the controller lacks answers the 404 page (rule routing.01).

import (
	"fmt"
	"regexp"
	"strings"
	"sync"
	"time"
	"unicode/utf8"
)

type handler func(c *Ctx) (*Obj, error)

func okBody() (*Obj, error) { return O("ok", int64(1)), nil }

func topicOr404(c *Ctx) (*Obj, error) {
	v, err := c.Param("id")
	if err != nil {
		return nil, err
	}
	id, ok := findID(v)
	if !ok {
		return nil, notFound()
	}
	t, err := findTopic(id)
	if err == nil && t == nil {
		err = notFound()
	}
	return t, err
}

func replyOr404(c *Ctx) (*Obj, error) {
	v, err := c.Param("id")
	if err != nil {
		return nil, err
	}
	id, ok := findID(v)
	if !ok {
		return nil, notFound()
	}
	r, err := findReply(id)
	if err == nil && r == nil {
		err = notFound()
	}
	return r, err
}

func userOr404(c *Ctx) (*Obj, error) {
	v, err := c.Param("id")
	if err != nil {
		return nil, err
	}
	slug, _ := v.(string)
	u, err := findUserByLogin(slug)
	if err == nil && u == nil {
		err = notFound()
	}
	return u, err
}

func idOf(r *Obj) int64 {
	n, _ := r.I("id")
	return n
}

// topicRead is `Rails.cache` `user:<id>:topic_read:<topic id>` (Redis in the original, process memory here).
var topicRead = struct {
	sync.Mutex
	m map[string]int64
}{m: map[string]int64{}}

// readTopic is `User#read_topic` -> `TopicReadJob`: the user's unread notifications about the topic and its replies
// become read.
func readTopic(user, topic *Obj) error {
	key := fmt.Sprintf("%d:%d", idOf(user), idOf(topic))
	last, ok := topic.I("last_reply_id")
	if !ok {
		last = -1
	}
	topicRead.Lock()
	seen, has := topicRead.m[key]
	topicRead.Unlock()
	if has && seen == last {
		return nil
	}
	ids, err := idList("id", "select id from replies where topic_id = $1 and deleted_at is null", idOf(topic))
	if err != nil {
		return err
	}
	if err := exec("update notifications set read_at = $1 where user_id = $2 and read_at is null and ((target_type = 'Topic' and target_id = $3) or (target_type = 'Reply' and target_id = any($4::int[])))",
		now(), idOf(user), idOf(topic), i32s(ids)); err != nil {
		return err
	}
	topicRead.Lock()
	topicRead.m[key] = last
	topicRead.Unlock()
	return nil
}

var range1to150 = rng(1, 150)

// page is `.offset(x).limit(y)` with Arel's casts; a negative value is a database error (500), a nil limit is ALL.
func page(offset, limit any) (int64, *int64, error) {
	o, hasO := castInt(offset)
	l, hasL := castInt(limit)
	if (hasO && o < 0) || (hasL && l < 0) {
		return 0, nil, serverError("negative OFFSET or LIMIT")
	}
	if !hasO {
		o = 0
	}
	if !hasL {
		return o, nil, nil
	}
	return o, &l, nil
}

func paging(c *Ctx) (int64, *int64, error) {
	if err := c.Optional("offset", int64(0), nil); err != nil {
		return 0, nil, err
	}
	if err := c.Optional("limit", int64(20), range1to150); err != nil {
		return 0, nil, err
	}
	p, err := c.Params()
	if err != nil {
		return 0, nil, err
	}
	return page(p.V("offset"), p.V("limit"))
}

func topicList(me *Obj, rows []*Obj, detail bool) ([]any, error) {
	out := make([]any, 0, len(rows))
	for _, t := range rows {
		j, err := topicJSON(me, t, detail)
		if err != nil {
			return nil, err
		}
		out = append(out, j)
	}
	return out, nil
}

func userList(me *Obj, rows []*Obj, detail bool) ([]any, error) {
	out := make([]any, 0, len(rows))
	for _, u := range rows {
		j, err := userJSON(me, u, detail)
		if err != nil {
			return nil, err
		}
		out = append(out, j)
	}
	return out, nil
}

func hello(c *Ctx) (*Obj, error) {
	user, err := c.Authorize()
	if err != nil {
		return nil, err
	}
	if err := c.Optional("limit", nil, rng(0, 100)); err != nil {
		return nil, err
	}
	u, err := userJSON(user, user, true)
	if err != nil {
		return nil, err
	}
	return O("user", u, "meta", O("time", time.Now().UTC().Format("2006-01-02T15:04:05.000+00:00"))), nil
}

func nodesIndex(c *Ctx) (*Obj, error) {
	rows, err := q("select * from nodes order by sort desc, id")
	if err != nil {
		return nil, err
	}
	out := make([]any, 0, len(rows))
	for _, n := range rows {
		out = append(out, nodeJSON(n))
	}
	return O("nodes", out), nil
}

func nodesShow(c *Ctx) (*Obj, error) {
	v, err := c.Param("id")
	if err != nil {
		return nil, err
	}
	var n *Obj
	if id, ok := findID(v); ok {
		if n, err = one("select * from nodes where id = $1", id); err != nil {
			return nil, err
		}
	}
	if n == nil {
		return nil, notFound()
	}
	return O("node", nodeJSON(n), "meta", nil), nil
}

func topicsIndex(c *Ctx) (*Obj, error) {
	if err := c.Optional("type", "last_actived", nil); err != nil {
		return nil, err
	}
	if err := c.Optional("node_id", nil, nil); err != nil {
		return nil, err
	}
	if err := c.Optional("offset", int64(0), nil); err != nil {
		return nil, err
	}
	if err := c.Optional("limit", int64(20), range1to150); err != nil {
		return nil, err
	}
	p, err := c.Params()
	if err != nil {
		return nil, err
	}
	k, ok := p.V("type").(string)
	if !ok {
		return nil, serverError("undefined method downcase")
	}
	k = strings.ToLower(k)
	p.Set("type", k)
	me, err := c.CurrentUser()
	if err != nil {
		return nil, err
	}
	wh := []string{"deleted_at is null", "grade <> -1"}
	args := []any{}
	node := p.V("node_id")
	if blank(node) {
		hide := []int64{}
		if me != nil {
			nodes, err := actionTargetIDs(idOf(me), "block", "Node")
			if err != nil {
				return nil, err
			}
			hide = append(hide, nodes...)
			users, err := actionTargetIDs(idOf(me), "block", "User")
			if err != nil {
				return nil, err
			}
			if len(users) > 0 {
				args = append(args, i32s(users))
				wh = append(wh, fmt.Sprintf("user_id <> all($%d::int[])", len(args)))
			}
		}
		if len(hide) > 0 {
			uniq := []int64{}
			for _, x := range hide {
				if !containsI(uniq, x) {
					uniq = append(uniq, x)
				}
			}
			args = append(args, i32s(uniq))
			wh = append(wh, fmt.Sprintf("node_id <> all($%d::int[])", len(args)))
		}
	} else {
		switch node.(type) {
		case *Obj, []any:
			return nil, serverError("node_id is not a scalar")
		}
		nid, ok := findID(node)
		var found *Obj
		if ok {
			if found, err = one("select id from nodes where id = $1", nid); err != nil {
				return nil, err
			}
		}
		if found == nil {
			return nil, notFound()
		}
		args = append(args, nid)
		wh = append(wh, fmt.Sprintf("node_id = $%d", len(args)))
	}
	order := "last_active_mark desc, id desc"
	switch k {
	case "recent":
		order = "id desc"
	case "no_reply":
		wh = append(wh, "replies_count = 0")
	case "popular":
		wh = append(wh, "likes_count > 5")
	case "excellent":
		wh = append(wh, "grade = 1")
		order = "id desc"
	}
	o, l, err := page(p.V("offset"), p.V("limit"))
	if err != nil {
		return nil, err
	}
	rows, err := q(fmt.Sprintf("select * from topics where %s order by %s limit %s offset %d", strings.Join(wh, " and "), order, limitSQL(l), o), args...)
	if err != nil {
		return nil, err
	}
	list, err := topicList(me, rows, false)
	if err != nil {
		return nil, err
	}
	return O("topics", list), nil
}

func topicsShow(c *Ctx) (*Obj, error) {
	topic, err := topicOr404(c)
	if err != nil {
		return nil, err
	}
	me, err := c.CurrentUser()
	if err != nil {
		return nil, err
	}
	meta := O("followed", false, "liked", false, "favorited", false)
	if me != nil {
		if err := readTopic(me, topic); err != nil {
			return nil, err
		}
		for _, x := range [][2]string{{"followed", "follow"}, {"liked", "like"}, {"favorited", "favorite"}} {
			a, err := findAction(idOf(me), x[1], "Topic", idOf(topic))
			if err != nil {
				return nil, err
			}
			meta.Set(x[0], a != nil)
		}
	}
	t, err := topicJSON(me, topic, true)
	if err != nil {
		return nil, err
	}
	return O("topic", t, "meta", meta), nil
}

// requireAll is `requires!` for each name, in order.
func requireAll(c *Ctx, names ...string) error {
	for _, n := range names {
		if err := c.Requires(n, nil); err != nil {
			return err
		}
	}
	return nil
}

func intOrNil(v any) any {
	if n, ok := castInt(v); ok {
		return n
	}
	return nil
}

func topicsCreate(c *Ctx) (*Obj, error) {
	me, err := c.Authorize()
	if err != nil {
		return nil, err
	}
	if err := requireAll(c, "title", "body", "node_id"); err != nil {
		return nil, err
	}
	if !can(me, "create", subject{kind: "TopicClass"}) {
		return nil, accessDenied("The current user does not have permission to create Topic.")
	}
	p, _ := c.Params()
	topic, err := createTopic(me, strOrNil(p.V("title")), strOrNil(p.V("body")), intOrNil(p.V("node_id")))
	if err != nil {
		return nil, err
	}
	t, err := topicJSON(me, topic, true)
	if err != nil {
		return nil, err
	}
	return O("topic", t, "meta", nil), nil
}

func topicsUpdate(c *Ctx) (*Obj, error) {
	me, err := c.Authorize()
	if err != nil {
		return nil, err
	}
	topic, err := topicOr404(c)
	if err != nil {
		return nil, err
	}
	if err := requireAll(c, "title", "body", "node_id"); err != nil {
		return nil, err
	}
	s := subject{kind: "Topic", record: topic}
	if !can(me, "update", s) {
		return nil, accessDenied("")
	}
	p, _ := c.Params()
	next := topic.Clone()
	canLock := can(me, "lock_node", s)
	if topic.V("lock_node") == false || canLock {
		next.Set("node_id", intOrNil(p.V("node_id")))
		if !eq(next.V("node_id"), topic.V("node_id")) || canLock {
			next.Set("lock_node", true)
		}
	}
	next.Set("title", strOrNil(p.V("title")))
	next.Set("body", strOrNil(p.V("body")))
	saved, err := saveTopic(topic, next, me)
	if err != nil {
		return nil, err
	}
	t, err := topicJSON(me, saved, true)
	if err != nil {
		return nil, err
	}
	return O("topic", t, "meta", nil), nil
}

func topicsDestroy(c *Ctx) (*Obj, error) {
	me, err := c.Authorize()
	if err != nil {
		return nil, err
	}
	topic, err := topicOr404(c)
	if err != nil {
		return nil, err
	}
	if !can(me, "destroy", subject{kind: "Topic", record: topic}) {
		return nil, accessDenied("")
	}
	if err := destroyTopicBy(topic, me); err != nil {
		return nil, err
	}
	return okBody()
}

func topicToggle(k string) handler {
	return func(c *Ctx) (*Obj, error) {
		me, err := c.Authorize()
		if err != nil {
			return nil, err
		}
		topic, err := topicOr404(c)
		if err != nil {
			return nil, err
		}
		switch k {
		case "follow":
			err = createAction(followTopic, idOf(me), idOf(topic))
		case "unfollow":
			err = destroyAction(followTopic, idOf(me), idOf(topic))
		case "favorite":
			err = createAction(favoriteTopic, idOf(me), idOf(topic))
		default:
			err = destroyAction(favoriteTopic, idOf(me), idOf(topic))
		}
		if err != nil {
			return nil, err
		}
		return okBody()
	}
}

func topicsBan(c *Ctx) (*Obj, error) {
	me, err := c.Authorize()
	if err != nil {
		return nil, err
	}
	topic, err := topicOr404(c)
	if err != nil {
		return nil, err
	}
	if !can(me, "ban", subject{kind: "Topic", record: topic}) {
		return nil, accessDenied("The current user does not have the authority to block other people's topics.")
	}
	if err := topicAction(topic, me, "ban"); err != nil {
		return nil, err
	}
	return okBody()
}

func topicsAction(c *Ctx) (*Obj, error) {
	me, err := c.Authorize()
	if err != nil {
		return nil, err
	}
	topic, err := topicOr404(c)
	if err != nil {
		return nil, err
	}
	v, err := c.Param("type")
	if err != nil {
		return nil, err
	}
	k, ok := v.(string)
	if !ok {
		return nil, serverError("undefined method to_sym")
	}
	if !can(me, k, subject{kind: "Topic", record: topic}) {
		return nil, accessDenied("")
	}
	if in(k, "excellent", "unexcellent", "normal", "ban", "close", "open") {
		if err := topicAction(topic, me, k); err != nil {
			return nil, err
		}
	}
	return okBody()
}

func topicsReplies(c *Ctx) (*Obj, error) {
	if c.method == "POST" {
		// `doorkeeper_authorize!` inside the action renders the 401 but does not stop it: the rest runs with whoever
		// the token names, and the second render ends as a 500.
		unauth := false
		if _, err := c.Authorize(); err != nil {
			if e := asE(err); e.kind != eUnauthorized {
				return nil, err
			}
			unauth = true
		}
		topic, err := topicOr404(c)
		if err != nil {
			return nil, err
		}
		out, err := createReplyAction(c, topic)
		if !unauth {
			return out, err
		}
		return nil, serverError("AbstractController::DoubleRenderError")
	}
	topic, err := topicOr404(c)
	if err != nil {
		return nil, err
	}
	p, err := c.Params()
	if err != nil {
		return nil, err
	}
	if lim := p.V("limit"); lim == nil || lim == false {
		p.Set("limit", int64(20))
	}
	me, err := c.CurrentUser()
	if err != nil {
		return nil, err
	}
	offset, err := toI(p.V("offset"))
	if err != nil {
		return nil, err
	}
	limit, err := toI(p.V("limit"))
	if err != nil {
		return nil, err
	}
	o, l, err := page(offset, limit)
	if err != nil {
		return nil, err
	}
	rows, err := q(fmt.Sprintf("select * from replies where topic_id = $1 order by id limit %s offset %d", limitSQL(l), o), idOf(topic))
	if err != nil {
		return nil, err
	}
	liked := make([]any, 0)
	if me != nil && len(rows) > 0 {
		ids := make([]int64, len(rows))
		for i, r := range rows {
			ids[i] = idOf(r)
		}
		got, err := idList("target_id", "select target_id from actions where user_type = 'User' and user_id = $1 and action_type = 'like' and target_type = 'Reply' and target_id = any($2::int[]) order by id", idOf(me), i32s(ids))
		if err != nil {
			return nil, err
		}
		liked = ints(got)
	}
	list := make([]any, 0, len(rows))
	for _, r := range rows {
		j, err := replyJSON(me, r, false)
		if err != nil {
			return nil, err
		}
		list = append(list, j)
	}
	return O("replies", list, "meta", O("user_liked_reply_ids", liked)), nil
}

func createReplyAction(c *Ctx, topic *Obj) (*Obj, error) {
	me, err := c.CurrentUser()
	if err != nil {
		return nil, err
	}
	if err := c.Requires("body", nil); err != nil {
		return nil, err
	}
	if !can(me, "create", subject{kind: "ReplyClass"}) {
		return nil, accessDenied("The current user does not have permission to reply to topics.")
	}
	if me == nil {
		return nil, serverError("no user")
	}
	p, _ := c.Params()
	reply, err := createReply(me, topic, strOrNil(p.V("body")))
	if err != nil {
		return nil, err
	}
	r, err := replyJSON(me, reply, true)
	if err != nil {
		return nil, err
	}
	return O("reply", r, "meta", nil), nil
}

func repliesShow(c *Ctx) (*Obj, error) {
	reply, err := replyOr404(c)
	if err != nil {
		return nil, err
	}
	me, err := c.CurrentUser()
	if err != nil {
		return nil, err
	}
	r, err := replyJSON(me, reply, true)
	if err != nil {
		return nil, err
	}
	return O("reply", r, "meta", nil), nil
}

func repliesUpdate(c *Ctx) (*Obj, error) {
	me, err := c.Authorize()
	if err != nil {
		return nil, err
	}
	reply, err := replyOr404(c)
	if err != nil {
		return nil, err
	}
	closed, err := topicClosed(reply)
	if err != nil {
		return nil, err
	}
	if !can(me, "update", subject{kind: "Reply", record: reply, closed: closed}) {
		return nil, accessDenied("")
	}
	if err := c.Requires("body", nil); err != nil {
		return nil, err
	}
	p, _ := c.Params()
	saved, err := updateReply(reply, strOrNil(p.V("body")))
	if err != nil {
		return nil, err
	}
	r, err := replyJSON(me, saved, true)
	if err != nil {
		return nil, err
	}
	return O("reply", r, "meta", nil), nil
}

func repliesDestroy(c *Ctx) (*Obj, error) {
	me, err := c.Authorize()
	if err != nil {
		return nil, err
	}
	reply, err := replyOr404(c)
	if err != nil {
		return nil, err
	}
	closed, err := topicClosed(reply)
	if err != nil {
		return nil, err
	}
	if !can(me, "destroy", subject{kind: "Reply", record: reply, closed: closed}) {
		return nil, accessDenied("")
	}
	if err := destroyReply(reply); err != nil {
		return nil, err
	}
	return okBody()
}

func likes(create bool) handler {
	return func(c *Ctx) (*Obj, error) {
		me, err := c.Authorize()
		if err != nil {
			return nil, err
		}
		if err := c.Requires("obj_type", list("topic", "reply")); err != nil {
			return nil, err
		}
		if err := c.Requires("obj_id", nil); err != nil {
			return nil, err
		}
		p, _ := c.Params()
		objType := p.V("obj_type")
		isTopic := objType == "topic"
		var target *Obj
		if id, ok := findID(p.V("obj_id")); ok {
			if isTopic {
				target, err = findTopic(id)
			} else {
				target, err = findReply(id)
			}
			if err != nil {
				return nil, err
			}
		}
		if target == nil {
			return nil, notFound()
		}
		def := likeReply
		if isTopic {
			def = likeTopic
		}
		if create {
			if !eq(target.V("user_id"), me.V("id")) {
				err = createAction(def, idOf(me), idOf(target))
			}
		} else {
			err = destroyAction(def, idOf(me), idOf(target))
		}
		if err != nil {
			return nil, err
		}
		var fresh *Obj
		if isTopic {
			fresh, err = findTopic(idOf(target))
		} else {
			fresh, err = findReply(idOf(target))
		}
		if err != nil {
			return nil, err
		}
		if fresh == nil {
			fresh = target
		}
		return O("obj_type", objType, "obj_id", idOf(target), "count", fresh.V("likes_count")), nil
	}
}

func notificationsIndex(c *Ctx) (*Obj, error) {
	me, err := c.Authorize()
	if err != nil {
		return nil, err
	}
	o, l, err := paging(c)
	if err != nil {
		return nil, err
	}
	rows, err := q(fmt.Sprintf("select * from notifications where user_id = $1 order by id desc limit %s offset %d", limitSQL(l), o), idOf(me))
	if err != nil {
		return nil, err
	}
	out := make([]any, 0, len(rows))
	for _, n := range rows {
		j, err := notificationJSON(me, n)
		if err != nil {
			return nil, err
		}
		out = append(out, j)
	}
	return O("notifications", out), nil
}

func notificationsRead(c *Ctx) (*Obj, error) {
	me, err := c.Authorize()
	if err != nil {
		return nil, err
	}
	if err := c.Requires("ids", nil); err != nil {
		return nil, err
	}
	p, _ := c.Params()
	items, ok := p.V("ids").([]any)
	if !ok {
		items = []any{p.V("ids")}
	}
	ids := []int64{}
	for _, x := range items {
		if n, ok := castInt(x); ok {
			if _, fits := findID(n); fits {
				ids = append(ids, n)
			}
		}
	}
	if len(ids) > 0 {
		if err := exec("update notifications set read_at = $1 where user_id = $2 and id = any($3::int[])", now(), idOf(me), i32s(ids)); err != nil {
			return nil, err
		}
	}
	return okBody()
}

func notificationsAll(c *Ctx) (*Obj, error) {
	me, err := c.Authorize()
	if err != nil {
		return nil, err
	}
	if err := exec("delete from notifications where user_id = $1", idOf(me)); err != nil {
		return nil, err
	}
	return okBody()
}

func notificationsUnread(c *Ctx) (*Obj, error) {
	me, err := c.Authorize()
	if err != nil {
		return nil, err
	}
	n, err := count("select count(*)::int as n from notifications where user_id = $1 and read_at is null", idOf(me))
	if err != nil {
		return nil, err
	}
	return O("count", n), nil
}

func notificationsDestroy(c *Ctx) (*Obj, error) {
	me, err := c.Authorize()
	if err != nil {
		return nil, err
	}
	v, err := c.Param("id")
	if err != nil {
		return nil, err
	}
	var n *Obj
	if id, ok := findID(v); ok {
		if n, err = one("select id from notifications where user_id = $1 and id = $2", idOf(me), id); err != nil {
			return nil, err
		}
	}
	if n == nil {
		return nil, notFound()
	}
	if err := exec("delete from notifications where id = $1", n.IP("id")); err != nil {
		return nil, err
	}
	return okBody()
}

func devices(create bool) handler {
	return func(c *Ctx) (*Obj, error) {
		me, err := c.Authorize()
		if err != nil {
			return nil, err
		}
		if err := c.Requires("platform", list("ios", "android")); err != nil {
			return nil, err
		}
		if err := c.Requires("token", nil); err != nil {
			return nil, err
		}
		p, _ := c.Params()
		pl, ok := p.V("platform").(string)
		if !ok {
			return nil, serverError("undefined method downcase")
		}
		platform := int64(1)
		if strings.ToLower(pl) == "ios" {
			platform = 0
		}
		token := strOrNil(p.V("token"))
		if !create {
			return okBodyAfter(exec("delete from devices where user_id = $1 and platform = $2 and token = $3", idOf(me), platform, token))
		}
		t := now()
		found, err := one("select id from devices where user_id = $1 and platform = $2 and token = $3", idOf(me), platform, token)
		if err != nil {
			return nil, err
		}
		switch {
		case found != nil:
			err = exec("update devices set last_actived_at = $1, updated_at = $1 where id = $2", t, found.IP("id"))
		case blankS(token):
			return nil, recordInvalid("Validation failed: Token can't be blank")
		default:
			err = exec("insert into devices (platform, user_id, token, last_actived_at, created_at, updated_at) values ($1,$2,$3,$4,$4,$4)", platform, idOf(me), token, t)
		}
		return okBodyAfter(err)
	}
}

func okBodyAfter(err error) (*Obj, error) {
	if err != nil {
		return nil, err
	}
	return okBody()
}

func usersIndex(c *Ctx) (*Obj, error) {
	if err := c.Optional("limit", int64(20), rng(1, 100)); err != nil {
		return nil, err
	}
	p, _ := c.Params()
	limit, err := toI(p.V("limit"))
	if err != nil {
		return nil, err
	}
	if limit > 100 {
		limit = 100
	}
	rows, err := q("select u.* from counters c join users u on u.id = c.countable_id where c.countable_type = 'User' and c.key = 'yearly_replies_count' order by c.value desc, c.id limit $1", limit)
	if err != nil {
		return nil, err
	}
	me, err := c.CurrentUser()
	if err != nil {
		return nil, err
	}
	out, err := userList(me, rows, false)
	if err != nil {
		return nil, err
	}
	return O("users", out), nil
}

func usersMe(c *Ctx) (*Obj, error) {
	me, err := c.Authorize()
	if err != nil {
		return nil, err
	}
	u, err := userJSON(me, me, true)
	if err != nil {
		return nil, err
	}
	return O("user", u, "meta", nil), nil
}

func usersShow(c *Ctx) (*Obj, error) {
	user, err := userOr404(c)
	if err != nil {
		return nil, err
	}
	me, err := c.CurrentUser()
	if err != nil {
		return nil, err
	}
	meta := O("followed", false, "blocked", false)
	if me != nil {
		for _, x := range [][2]string{{"followed", "follow"}, {"blocked", "block"}} {
			a, err := findAction(idOf(me), x[1], "User", idOf(user))
			if err != nil {
				return nil, err
			}
			meta.Set(x[0], a != nil)
		}
	}
	u, err := userJSON(me, user, true)
	if err != nil {
		return nil, err
	}
	return O("user", u, "meta", meta), nil
}

func usersTopics(c *Ctx) (*Obj, error) {
	user, err := userOr404(c)
	if err != nil {
		return nil, err
	}
	if err := c.Optional("order", "recent", list("recent", "likes", "replies")); err != nil {
		return nil, err
	}
	o, l, err := paging(c)
	if err != nil {
		return nil, err
	}
	p, _ := c.Params()
	order := "id desc"
	switch p.V("order") {
	case "likes":
		order = "likes_count desc, id desc"
	case "replies":
		order = "replies_count desc, id desc"
	}
	rows, err := q(fmt.Sprintf("select * from topics where user_id = $1 and deleted_at is null order by %s limit %s offset %d", order, limitSQL(l), o), idOf(user))
	if err != nil {
		return nil, err
	}
	me, err := c.CurrentUser()
	if err != nil {
		return nil, err
	}
	list, err := topicList(me, rows, false)
	if err != nil {
		return nil, err
	}
	return O("topics", list), nil
}

func usersReplies(c *Ctx) (*Obj, error) {
	user, err := userOr404(c)
	if err != nil {
		return nil, err
	}
	if err := c.Optional("order", "recent", list("recent")); err != nil {
		return nil, err
	}
	o, l, err := paging(c)
	if err != nil {
		return nil, err
	}
	rows, err := q(fmt.Sprintf("select * from replies where user_id = $1 and deleted_at is null order by id desc limit %s offset %d", limitSQL(l), o), idOf(user))
	if err != nil {
		return nil, err
	}
	me, err := c.CurrentUser()
	if err != nil {
		return nil, err
	}
	out := make([]any, 0, len(rows))
	for _, r := range rows {
		j, err := replyJSON(me, r, true)
		if err != nil {
			return nil, err
		}
		out = append(out, j)
	}
	return O("replies", out), nil
}

func usersFavorites(c *Ctx) (*Obj, error) {
	user, err := userOr404(c)
	if err != nil {
		return nil, err
	}
	o, l, err := paging(c)
	if err != nil {
		return nil, err
	}
	rows, err := q(fmt.Sprintf("select t.* from topics t join actions a on a.target_id = t.id where a.action_type = 'favorite' and a.target_type = 'Topic' and a.user_type = 'User' and a.user_id = $1 and t.deleted_at is null order by a.id desc limit %s offset %d", limitSQL(l), o), idOf(user))
	if err != nil {
		return nil, err
	}
	me, err := c.CurrentUser()
	if err != nil {
		return nil, err
	}
	list, err := topicList(me, rows, false)
	if err != nil {
		return nil, err
	}
	return O("topics", list), nil
}

var userListSQL = map[string]string{
	"followers": "select u.* from users u join actions a on a.user_id = u.id where a.action_type = 'follow' and a.target_type = 'User' and a.user_type = 'User' and a.target_id = $1 order by a.id asc",
	"following": "select u.* from users u join actions a on a.target_id = u.id where a.action_type = 'follow' and a.target_type = 'User' and a.user_type = 'User' and a.user_id = $1 order by a.id asc",
	"blocked":   "select u.* from users u join actions a on a.target_id = u.id where a.action_type = 'block' and a.target_type = 'User' and a.user_type = 'User' and a.user_id = $1 order by a.id asc",
}

func usersList(key string) handler {
	return func(c *Ctx) (*Obj, error) {
		var me *Obj
		var err error
		if key == "blocked" {
			if me, err = c.Authorize(); err != nil {
				return nil, err
			}
		}
		user, err := userOr404(c)
		if err != nil {
			return nil, err
		}
		o, l, err := paging(c)
		if err != nil {
			return nil, err
		}
		if key == "blocked" && (me == nil || idOf(me) != idOf(user)) {
			return nil, accessDenied("不可以获取其他人的 block_users 列表。")
		}
		rows, err := q(fmt.Sprintf("%s limit %s offset %d", userListSQL[key], limitSQL(l), o), idOf(user))
		if err != nil {
			return nil, err
		}
		viewer, err := c.CurrentUser()
		if err != nil {
			return nil, err
		}
		out, err := userList(viewer, rows, false)
		if err != nil {
			return nil, err
		}
		return O(key, out), nil
	}
}

func userToggle(k string) handler {
	return func(c *Ctx) (*Obj, error) {
		me, err := c.Authorize()
		if err != nil {
			return nil, err
		}
		user, err := userOr404(c)
		if err != nil {
			return nil, err
		}
		switch k {
		case "follow":
			err = createAction(followUser, idOf(me), idOf(user))
		case "unfollow":
			err = destroyAction(followUser, idOf(me), idOf(user))
		case "block":
			err = createAction(blockUser, idOf(me), idOf(user))
		default:
			err = destroyAction(blockUser, idOf(me), idOf(user))
		}
		return okBodyAfter(err)
	}
}

func photosCreate(c *Ctx) (*Obj, error) {
	if _, err := c.Authorize(); err != nil {
		return nil, err
	}
	if err := c.Requires("file", nil); err != nil {
		return nil, err
	}
	return nil, serverError("photo upload is not part of the port")
}

func routeNotFound(c *Ctx) (*Obj, error) { return nil, notFound() }

// route is one line of `rails routes`: methods, the pattern, its parameter names, the action (nil: the controller
// lacks it, so Rails answers the 404 page).
type route struct {
	methods []string
	pattern *regexp.Regexp
	keys    []string
	h       handler
}

var reKey = regexp.MustCompile(`:(\w+)`)

func mkRoute(methods, path string, h handler) route {
	keys := []string{}
	src := reKey.ReplaceAllStringFunc(path, func(m string) string {
		keys = append(keys, m[1:])
		return `([^/.?]+)`
	})
	return route{strings.Split(methods, "|"), regexp.MustCompile("^" + src + "$"), keys, h}
}

func resources(name string, index, create, show, update, destroy handler, members ...route) []route {
	p := "/api/v3/" + name
	return append(members,
		mkRoute("GET", p, index),
		mkRoute("POST", p, create),
		mkRoute("GET", p+"/new", nil),
		mkRoute("GET", p+"/:id/edit", nil),
		mkRoute("GET", p+"/:id", show),
		mkRoute("PATCH|PUT", p+"/:id", update),
		mkRoute("DELETE", p+"/:id", destroy),
	)
}

func singular(name string, create, destroy handler) []route {
	p := "/api/v3/" + name
	return []route{mkRoute("GET", p+"/new", nil), mkRoute("GET", p+"/edit", nil), mkRoute("POST", p, create), mkRoute("GET", p, nil), mkRoute("PATCH|PUT", p, nil), mkRoute("DELETE", p, destroy)}
}

func m(method, path string, h handler) route { return mkRoute(method, "/api/v3"+path, h) }

var routes = buildRoutes()

func buildRoutes() []route {
	r := []route{m("GET", "/hello", hello)}
	r = append(r, singular("devices", devices(true), devices(false))...)
	r = append(r, singular("likes", likes(true), likes(false))...)
	r = append(r, resources("nodes", nodesIndex, nil, nodesShow, nil, nil)...)
	r = append(r, resources("photos", nil, photosCreate, nil, nil, nil)...)
	r = append(r, resources("notifications", notificationsIndex, nil, nil, nil, notificationsDestroy,
		m("POST", "/notifications/read", notificationsRead), m("GET", "/notifications/unread_count", notificationsUnread), m("DELETE", "/notifications/all", notificationsAll))...)
	r = append(r, resources("topics", topicsIndex, topicsCreate, topicsShow, topicsUpdate, topicsDestroy,
		m("POST", "/topics/:id", topicsUpdate),
		m("GET", "/topics/:id/replies", topicsReplies),
		m("POST", "/topics/:id/replies", topicsReplies),
		m("POST", "/topics/:id/follow", topicToggle("follow")),
		m("POST", "/topics/:id/unfollow", topicToggle("unfollow")),
		m("POST", "/topics/:id/favorite", topicToggle("favorite")),
		m("POST", "/topics/:id/unfavorite", topicToggle("unfavorite")),
		m("POST", "/topics/:id/ban", topicsBan),
		m("POST", "/topics/:id/action", topicsAction))...)
	r = append(r, resources("replies", nil, nil, repliesShow, repliesUpdate, repliesDestroy, m("POST", "/replies/:id", repliesUpdate))...)
	r = append(r, resources("users", usersIndex, nil, usersShow, nil, nil,
		m("GET", "/users/me", usersMe),
		m("GET", "/users/:id/topics", usersTopics),
		m("GET", "/users/:id/replies", usersReplies),
		m("GET", "/users/:id/favorites", usersFavorites),
		m("GET", "/users/:id/followers", usersList("followers")),
		m("GET", "/users/:id/following", usersList("following")),
		m("GET", "/users/:id/blocked", usersList("blocked")),
		m("POST", "/users/:id/follow", userToggle("follow")),
		m("POST", "/users/:id/unfollow", userToggle("unfollow")),
		m("POST", "/users/:id/block", userToggle("block")),
		m("POST", "/users/:id/unblock", userToggle("unblock")))...)
	return append(r, mkRoute("GET|POST|PUT|PATCH|DELETE|OPTIONS|HEAD", "/api/v3/(.*)", routeNotFound))
}

// match finds the first route of the table for the path and method, with its decoded parameters.
func match(path, method string) (*route, [][2]string, bool, error) {
	for i := range routes {
		rt := &routes[i]
		g := rt.pattern.FindStringSubmatch(path)
		if g == nil || !in(method, rt.methods...) {
			continue
		}
		params := [][2]string{}
		for j, k := range rt.keys {
			// percent-decoded as Rack does (an invalid escape stays as it is); bytes that are not UTF-8 are a 500
			v := percentDecode(g[j+1])
			if !utf8.Valid(v) {
				return nil, nil, false, serverError("URIError")
			}
			params = append(params, [2]string{k, string(v)})
		}
		return rt, params, true, nil
	}
	return nil, nil, false, nil
}
