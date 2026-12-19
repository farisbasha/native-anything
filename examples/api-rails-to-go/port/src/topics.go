package main

// Topic, Reply and their callbacks (app/models/topic.rb, reply.rb and their concerns), and the jobs the rig runs
// inline (patches/0001-inline-jobs.patch), written as SQL in the order the callbacks run (rule data.04).

import (
	"fmt"
	"regexp"
	"strconv"
	"strings"
	"time"
)

func blankS(s any) bool {
	v, ok := s.(string)
	return !ok || strings.TrimSpace(v) == ""
}

func invalid(messages []string) error {
	return recordInvalid("Validation failed: " + strings.Join(messages, ", "))
}

var reMention = regexp.MustCompile(`@([A-Za-z0-9\-_.]{3,20})`)

// mentionedUserIDs is `Mentionable#extract_mentioned_users`: up to five users named in the body replace the stored
// list; a body without a mention keeps the list.
func mentionedUserIDs(body string, author *Obj, current []int64) ([]int64, error) {
	own := ""
	if author != nil {
		if l, ok := author.S("login"); ok {
			own = strings.ToLower(l)
		}
	}
	logins := []string{}
	for _, m := range reMention.FindAllStringSubmatch(body, -1) {
		l := strings.ToLower(m[1])
		if author == nil || l != own {
			logins = append(logins, l)
		}
	}
	if len(logins) == 0 {
		return current, nil
	}
	return idList("id", "select id from users where lower(login) = any($1::text[]) order by id limit 5", logins)
}

// sendMentionNotifications is `Mentionable#send_mention_notification`.
func sendMentionNotifications(k string, record *Obj, mentioned []int64) error {
	users, err := idList("id", "select id from users where id = any($1::int[]) order by id", i32s(mentioned))
	if err != nil {
		return err
	}
	author, _ := record.I("user_id")
	for _, uid := range users {
		if uid == author && !record.Null("user_id") {
			continue
		}
		t := now()
		if k == "Reply" {
			err = exec("insert into notifications (notify_type, actor_id, user_id, target_type, target_id, second_target_type, second_target_id, created_at, updated_at) values ($1,$2,$3,$4,$5,$6,$7,$8,$8)",
				"mention", record.IP("user_id"), uid, "Reply", record.IP("id"), "Topic", record.IP("topic_id"), t)
		} else {
			err = exec("insert into notifications (notify_type, actor_id, user_id, target_type, target_id, created_at, updated_at) values ($1,$2,$3,$4,$5,$6,$6)",
				"mention", record.IP("user_id"), uid, "Topic", record.IP("id"), t)
		}
		if err != nil {
			return err
		}
	}
	return nil
}

func deleteNotificationMentions(k string, id any) error {
	return exec("delete from notifications where notify_type = 'mention' and target_type = $1 and target_id = $2", k, id)
}

// activeMark is `Time.now.to_i`; with the rig's strict mark never equal to an existing mark.
func activeMark() (int64, error) {
	n := time.Now().Unix()
	if !strictActiveMark() {
		return n, nil
	}
	r, err := one("select coalesce(max(last_active_mark), 0) as m from topics")
	if err != nil {
		return 0, err
	}
	top, _ := r.I("m")
	if top+1 > n {
		return top + 1, nil
	}
	return n, nil
}

// createTopic is POST /api/v3/topics: `Topic.new` + `save!` with the validations and callbacks.
func createTopic(user *Obj, title, body, nodeID any) (*Obj, error) {
	errs := []string{}
	if blankS(title) {
		errs = append(errs, "Title can't be blank")
	}
	if blankS(body) {
		errs = append(errs, "Content can't be blank")
	}
	if nodeID == nil {
		errs = append(errs, "Node can't be blank")
	}
	if len(errs) > 0 {
		return nil, invalid(errs)
	}
	text, _ := body.(string)
	mentioned, err := mentionedUserIDs(text, user, []int64{})
	if err != nil {
		return nil, err
	}
	t := now()
	mark, err := activeMark()
	if err != nil {
		return nil, err
	}
	row, err := one("insert into topics (user_id, node_id, title, body, last_active_mark, mentioned_user_ids, created_at, updated_at) values ($1,$2,$3,$4,$5,$6,$7,$7) returning *",
		user.IP("id"), nodeID, title, text, mark, i32s(mentioned), t)
	if err != nil {
		return nil, err
	}
	if row == nil {
		return nil, serverError("insert")
	}
	if err := exec("update users set topics_count = coalesce(topics_count, 0) + 1 where id = $1", user.IP("id")); err != nil {
		return nil, err
	}
	if err := exec("update nodes set topics_count = coalesce(topics_count, 0) + 1 where id = $1", nodeID); err != nil {
		return nil, err
	}
	if err := sendMentionNotifications("Topic", row, mentioned); err != nil {
		return nil, err
	}
	if err := mentionTopicJob("Topic", row); err != nil {
		return nil, err
	}
	if err := topicReferenceJob("Topic", row); err != nil {
		return nil, err
	}
	return row, notifyTopicJob(row)
}

// saveTopic is `Topic#save!` after the controller set the attributes: validations, `before_save`, an UPDATE only for
// the changed columns (ActiveRecord's dirty tracking, rule data.05).
func saveTopic(topic, next, actor *Obj) (*Obj, error) {
	errs := []string{}
	if blankS(next.V("title")) {
		errs = append(errs, "Title can't be blank")
	}
	if blankS(next.V("body")) {
		errs = append(errs, "Content can't be blank")
	}
	if next.Null("node_id") {
		errs = append(errs, "Node can't be blank")
	}
	if len(errs) > 0 {
		return nil, invalid(errs)
	}
	var author *Obj
	var err error
	if id, ok := next.I("user_id"); ok {
		if author, err = findUserByID(id); err != nil {
			return nil, err
		}
	}
	text, _ := next.S("body")
	mentioned, err := mentionedUserIDs(text, author, idsOf(topic.V("mentioned_user_ids")))
	if err != nil {
		return nil, err
	}
	next.Set("mentioned_user_ids", ints(mentioned))
	changed := []string{}
	for _, k := range []string{"title", "body", "node_id", "lock_node", "mentioned_user_ids"} {
		if !eq(next.V(k), topic.V(k)) {
			changed = append(changed, k)
		}
	}
	if len(changed) == 0 {
		return topic, nil
	}
	sets := make([]string, len(changed))
	args := []any{}
	for i, k := range changed {
		sets[i] = fmt.Sprintf("%s = $%d", k, i+1)
		v := next.V(k)
		switch k {
		case "node_id":
			args = append(args, next.IP(k))
		case "lock_node":
			b, ok := v.(bool)
			if ok {
				args = append(args, b)
			} else {
				args = append(args, nil)
			}
		case "mentioned_user_ids":
			args = append(args, i32s(idsOf(v)))
		default:
			s, ok := v.(string)
			if ok {
				args = append(args, s)
			} else {
				args = append(args, nil)
			}
		}
	}
	args = append(args, now(), topic.IP("id"))
	row, err := one(fmt.Sprintf("update topics set %s, updated_at = $%d where id = $%d returning *", strings.Join(sets, ", "), len(changed)+1, len(changed)+2), args...)
	if err != nil {
		return nil, err
	}
	if row == nil {
		return nil, serverError("update")
	}
	if in("node_id", changed...) {
		if err := exec("update nodes set topics_count = coalesce(topics_count, 0) - 1 where id = $1", topic.IP("node_id")); err != nil {
			return nil, err
		}
		if err := exec("update nodes set topics_count = coalesce(topics_count, 0) + 1 where id = $1", next.IP("node_id")); err != nil {
			return nil, err
		}
		if isAdmin(actor) || userState(actor) == stateMaintainer {
			exists, err := one("select 1 as x from nodes where id = $1", next.IP("node_id"))
			if err != nil {
				return nil, err
			}
			if exists != nil {
				if err := exec("insert into notifications (notify_type, user_id, target_type, target_id, second_target_type, second_target_id, created_at, updated_at) values ('node_changed',$1,'Topic',$2,'Node',$3,$4,$4)",
					topic.IP("user_id"), topic.IP("id"), next.IP("node_id"), now()); err != nil {
					return nil, err
				}
			}
		}
	}
	if err := mentionTopicJob("Topic", row); err != nil {
		return nil, err
	}
	return row, topicReferenceJob("Topic", row)
}

// updateLastReply is `Topic#update_last_reply`.
func updateLastReply(topicID int64, reply *Obj, force bool) error {
	if reply == nil && !force {
		return nil
	}
	topic, err := one("select * from topics where id = $1 and deleted_at is null", topicID)
	if err != nil || topic == nil {
		return err
	}
	mark := topic.V("last_active_mark")
	if s, ok := topic.S("created_at"); ok {
		if created, err := time.Parse(tsLayout, s); err == nil && created.After(time.Now().UTC().AddDate(0, -1, 0)) {
			m, err := activeMark()
			if err != nil {
				return err
			}
			mark = m
		}
	}
	n, err := count("select count(*)::int as n from replies where topic_id = $1 and deleted_at is null and action is null", topicID)
	if err != nil {
		return err
	}
	var lastUser *Obj
	if reply != nil {
		if uid, ok := reply.I("user_id"); ok {
			if lastUser, err = findUserByID(uid); err != nil {
				return err
			}
		}
	}
	var repliedAt, lastID, lastUserID, lastLogin any
	if reply != nil {
		repliedAt, lastID, lastUserID = reply.V("created_at"), reply.V("id"), reply.V("user_id")
	}
	if lastUser != nil {
		lastLogin = lastUser.V("login")
	}
	next := [][2]any{
		{"last_active_mark", mark},
		{"replied_at", repliedAt},
		{"replies_count", n},
		{"last_reply_id", lastID},
		{"last_reply_user_id", lastUserID},
		{"last_reply_user_login", lastLogin},
	}
	sets := []string{}
	args := []any{}
	for _, kv := range next {
		k := kv[0].(string)
		if eq(topic.V(k), kv[1]) {
			continue
		}
		sets = append(sets, fmt.Sprintf("%s = $%d", k, len(sets)+1))
		switch k {
		case "replied_at":
			args = append(args, parseTS(kv[1]))
		case "last_reply_user_login":
			if s, ok := kv[1].(string); ok {
				args = append(args, s)
			} else {
				args = append(args, nil)
			}
		default:
			if i, ok := kv[1].(int64); ok {
				args = append(args, i)
			} else {
				args = append(args, nil)
			}
		}
	}
	if len(sets) == 0 {
		return nil
	}
	args = append(args, now(), topicID)
	return exec(fmt.Sprintf("update topics set %s, updated_at = $%d where id = $%d", strings.Join(sets, ", "), len(sets)+1, len(sets)+2), args...)
}

// replyErrors are the Reply validations, in the original's order.
func replyErrors(body any, topicID, userID, id any, system bool, topic *Obj) ([]string, error) {
	errs := []string{}
	if !system && blankS(body) {
		errs = append(errs, "Reply Content can't be blank")
	}
	if !system {
		var b any
		if s, ok := body.(string); ok {
			b = s
		}
		dup, err := one("select 1 as x from replies where body = $1 and topic_id = $2 and user_id = $3 and ($4::int is null or id <> $4) limit 1", b, topicID, userID, id)
		if err != nil {
			return nil, err
		}
		if dup != nil {
			errs = append(errs, "Reply Content Cannot submit same content in repeatedly.")
		}
	}
	if topic != nil && !topic.Null("closed_at") && !system {
		errs = append(errs, "Topic Topic has been closed, no longer accepting create or update replies.")
	}
	return errs, nil
}

var reVote = regexp.MustCompile(`^(\+1|:\+1:|:thumbsup:|:plus1:|\x{1F44D})`)

// createReply is POST /api/v3/topics/:id/replies.
func createReply(user, topic *Obj, body any) (*Obj, error) {
	errs, err := replyErrors(body, topic.IP("id"), user.IP("id"), nil, false, topic)
	if err != nil {
		return nil, err
	}
	if len(errs) > 0 {
		return nil, invalid(errs)
	}
	text, _ := body.(string)
	mentioned, err := mentionedUserIDs(text, user, []int64{})
	if err != nil {
		return nil, err
	}
	t := now()
	r, err := one("insert into replies (user_id, topic_id, body, mentioned_user_ids, created_at, updated_at) values ($1,$2,$3,$4,$5,$5) returning *",
		user.IP("id"), topic.IP("id"), body, i32s(mentioned), t)
	if err != nil {
		return nil, err
	}
	if r == nil {
		return nil, serverError("insert")
	}
	if err := exec("update users set replies_count = coalesce(replies_count, 0) + 1 where id = $1", user.IP("id")); err != nil {
		return nil, err
	}
	if err := exec("update topics set updated_at = $1 where id = $2", t, topic.IP("id")); err != nil {
		return nil, err
	}
	if err := sendMentionNotifications("Reply", r, mentioned); err != nil {
		return nil, err
	}
	if err := mentionTopicJob("Reply", r); err != nil {
		return nil, err
	}
	if err := topicReferenceJob("Reply", r); err != nil {
		return nil, err
	}
	uid, _ := user.I("id")
	tid, _ := topic.I("id")
	if reVote.MatchString(strings.TrimSpace(text)) && !eq(topic.V("user_id"), user.V("id")) {
		if err := createAction(likeTopic, uid, tid); err != nil {
			return nil, err
		}
	}
	if err := notifyReplyJob(r); err != nil {
		return nil, err
	}
	return r, updateLastReply(tid, r, false)
}

// updateReply is POST /api/v3/replies/:id.
func updateReply(reply *Obj, body any) (*Obj, error) {
	topic, err := one("select * from topics where id = $1 and deleted_at is null", reply.IP("topic_id"))
	if err != nil {
		return nil, err
	}
	action, _ := reply.S("action")
	system := action != ""
	errs, err := replyErrors(body, reply.IP("topic_id"), reply.IP("user_id"), reply.IP("id"), system, topic)
	if err != nil {
		return nil, err
	}
	if len(errs) > 0 {
		return nil, invalid(errs)
	}
	if eq(body, reply.V("body")) {
		return reply, nil
	}
	var author *Obj
	if uid, ok := reply.I("user_id"); ok {
		if author, err = findUserByID(uid); err != nil {
			return nil, err
		}
	}
	text, _ := body.(string)
	mentioned, err := mentionedUserIDs(text, author, idsOf(reply.V("mentioned_user_ids")))
	if err != nil {
		return nil, err
	}
	t := now()
	r, err := one("update replies set body = $1, mentioned_user_ids = $2, updated_at = $3 where id = $4 returning *", body, i32s(mentioned), t, reply.IP("id"))
	if err != nil {
		return nil, err
	}
	if r == nil {
		return nil, serverError("update")
	}
	if err := exec("update topics set updated_at = $1 where id = $2", t, reply.IP("topic_id")); err != nil {
		return nil, err
	}
	if err := mentionTopicJob("Reply", r); err != nil {
		return nil, err
	}
	return r, topicReferenceJob("Reply", r)
}

// destroyReply is `Reply#destroy` (SoftDelete).
func destroyReply(reply *Obj) error {
	t := now()
	id, topicID := reply.IP("id"), reply.IP("topic_id")
	if err := exec("update replies set deleted_at = $1, updated_at = $1 where id = $2", t, id); err != nil {
		return err
	}
	if err := exec("update topics set updated_at = $1 where id = $2", t, topicID); err != nil {
		return err
	}
	topic, err := one("select * from topics where id = $1 and deleted_at is null", topicID)
	if err != nil {
		return err
	}
	if topic != nil {
		if eq(topic.V("last_reply_user_id"), reply.V("user_id")) {
			prev, err := one("select * from replies where topic_id = $1 and deleted_at is null and action is null and id <> $2 order by id desc limit 1", topicID, id)
			if err != nil {
				return err
			}
			tid, _ := reply.I("topic_id")
			if err := updateLastReply(tid, prev, true); err != nil {
				return err
			}
		}
		if err := exec("update topics set updated_at = $1 where id = $2", now(), topicID); err != nil {
			return err
		}
	}
	if err := exec("delete from notifications where notify_type = 'topic_reply' and target_type = 'Reply' and target_id = $1", id); err != nil {
		return err
	}
	return deleteNotificationMentions("Reply", id)
}

// destroyTopicBy is `Topic#destroy_by(user)`.
func destroyTopicBy(topic, user *Obj) error {
	id := topic.IP("id")
	var login any
	if l, ok := user.S("login"); ok {
		login = l
	}
	if err := exec("update topics set who_deleted = $1, updated_at = $2 where id = $3", login, now(), id); err != nil {
		return err
	}
	replies, err := q("select * from replies where topic_id = $1 and deleted_at is null order by id", id)
	if err != nil {
		return err
	}
	for _, r := range replies {
		if err := destroyReply(r); err != nil {
			return err
		}
	}
	t := now()
	if err := exec("update topics set deleted_at = $1, updated_at = $1 where id = $2", t, id); err != nil {
		return err
	}
	return deleteNotificationMentions("Topic", id)
}

// createSystemEvent is `Reply.create_system_event!`.
func createSystemEvent(user *Obj, topicID int64, action string) error {
	t := now()
	if err := exec("insert into replies (user_id, topic_id, body, action, mentioned_user_ids, created_at, updated_at) values ($1,$2,$3,$4,$5,$6,$6)",
		user.IP("id"), topicID, "", action, []int32{}, t); err != nil {
		return err
	}
	if err := exec("update users set replies_count = coalesce(replies_count, 0) + 1 where id = $1", user.IP("id")); err != nil {
		return err
	}
	return exec("update topics set updated_at = $1 where id = $2", t, topicID)
}

func setTopic(id int64, set string, extra ...any) error {
	args := append(append([]any{}, extra...), now(), id)
	return exec(fmt.Sprintf("update topics set %s, updated_at = $%d where id = $%d", set, len(extra)+1, len(extra)+2), args...)
}

// topicAction is `Topic#close!`, `open!`, `ban!`, `excellent!`, `unexcellent!`, `normal!`.
func topicAction(topic, user *Obj, k string) error {
	id, _ := topic.I("id")
	switch k {
	case "excellent":
		if err := createSystemEvent(user, id, "excellent"); err != nil {
			return err
		}
		return setTopic(id, "grade = 1")
	case "unexcellent":
		if err := createSystemEvent(user, id, "unexcellent"); err != nil {
			return err
		}
		return setTopic(id, "grade = 0")
	case "normal":
		return setTopic(id, "grade = 0")
	case "ban":
		if err := setTopic(id, "grade = -1"); err != nil {
			return err
		}
		return createSystemEvent(user, id, "ban")
	case "close":
		if err := createSystemEvent(user, id, "close"); err != nil {
			return err
		}
		return setTopic(id, "closed_at = $1", now())
	case "open":
		if err := setTopic(id, "closed_at = null"); err != nil {
			return err
		}
		return createSystemEvent(user, id, "reopen")
	}
	return nil
}

// topicLinkIDs is `MentionTopic`'s TOPIC_LINK_REGEXP: links to topics of this site.
func topicLinkIDs(body string) []int64 {
	re := regexp.MustCompile(`(?i)://` + regexp.QuoteMeta(siteDomain()) + `/topics/(\d+)`)
	out := []int64{}
	for _, m := range re.FindAllStringSubmatch(body, -1) {
		if n, err := strconv.ParseInt(m[1], 10, 64); err == nil {
			out = append(out, n)
		}
	}
	return out
}

func ownTopic(k string, row *Obj) int64 {
	if k == "Topic" {
		n, _ := row.I("id")
		return n
	}
	n, _ := row.I("topic_id")
	return n
}

// mentionTopicJob is `MentionTopicJob`: every linked topic gets a `mention` reply pointing back, once per target.
func mentionTopicJob(k string, row *Obj) error {
	own := ownTopic(k, row)
	body, _ := row.S("body")
	ids := []int64{}
	for _, id := range topicLinkIDs(body) {
		if id != own {
			ids = append(ids, id)
		}
	}
	if len(ids) == 0 {
		return nil
	}
	topics, err := q("select id, closed_at from topics where id = any($1::int[]) and deleted_at is null order by id", i32s(ids))
	if err != nil {
		return err
	}
	rid, _ := row.I("id")
	ridS := strconv.FormatInt(rid, 10)
	for _, t := range topics {
		exists, err := one("select 1 as x from replies where topic_id = $1 and target_type = $2 and target_id = $3 and deleted_at is null limit 1", t.IP("id"), k, ridS)
		if err != nil {
			return err
		}
		if exists != nil {
			continue
		}
		n := now()
		if err := exec("insert into replies (user_id, topic_id, body, action, target_type, target_id, mentioned_user_ids, created_at, updated_at) values ($1,$2,'','mention',$3,$4,$5,$6,$6)",
			row.IP("user_id"), t.IP("id"), k, ridS, []int32{}, n); err != nil {
			return err
		}
		if err := exec("update users set replies_count = coalesce(replies_count, 0) + 1 where id = $1", row.IP("user_id")); err != nil {
			return err
		}
		if err := exec("update topics set updated_at = $1 where id = $2", n, t.IP("id")); err != nil {
			return err
		}
	}
	return nil
}

var reTopicRef = regexp.MustCompile(`/topics/(\d+)`)

// topicReferenceJob is `TopicReferenceJob`.
func topicReferenceJob(k string, row *Obj) error {
	body, _ := row.S("body")
	if strings.TrimSpace(body) == "" {
		return nil
	}
	referer := ownTopic(k, row)
	ids := []int64{}
	for _, m := range reTopicRef.FindAllStringSubmatch(body, -1) {
		if id, err := strconv.ParseInt(m[1], 10, 64); err == nil && id != referer && !containsI(ids, id) {
			ids = append(ids, id)
		}
	}
	exist, err := idList("id", "select id from topics where id = any($1::int[]) and deleted_at is null", i32s(ids))
	if err != nil {
		return err
	}
	for _, target := range exist {
		has, err := one("select 1 as x from actions where action_type = 'reference' and target_type = 'Topic' and target_id = $1 and user_type = 'Topic' and user_id = $2", target, referer)
		if err != nil {
			return err
		}
		if has == nil {
			if err := exec("insert into actions (action_type, target_type, target_id, user_type, user_id, created_at, updated_at) values ('reference','Topic',$1,'Topic',$2,$3,$3)", target, referer, now()); err != nil {
				return err
			}
		}
	}
	all := append([]int64{referer}, exist...)
	return exec("update topics set updated_at = $1 where id = any($2::int[])", now(), i32s(all))
}

// notifyTopicJob is `NotifyTopicJob`.
func notifyTopicJob(topic *Obj) error {
	author, hasAuthor := topic.I("user_id")
	followers, err := idList("user_id", "select user_id from actions where action_type = 'follow' and target_type = 'User' and target_id = $1 and user_type = 'User' order by id", topic.IP("user_id"))
	if err != nil {
		return err
	}
	mentioned := idsOf(topic.V("mentioned_user_ids"))
	n := now()
	for _, uid := range followers {
		if containsI(mentioned, uid) || (hasAuthor && uid == author) {
			continue
		}
		if err := exec("insert into notifications (notify_type, target_type, target_id, actor_id, user_id, created_at, updated_at) values ('topic','Topic',$1,$2,$3,$4,$4)",
			topic.IP("id"), topic.IP("user_id"), uid, n); err != nil {
			return err
		}
	}
	return nil
}

// notifyReplyJob is `NotifyReplyJob`.
func notifyReplyJob(reply *Obj) error {
	if a, _ := reply.S("action"); a != "" {
		return nil
	}
	topic, err := one("select * from topics where id = $1 and deleted_at is null", reply.IP("topic_id"))
	if err != nil {
		return err
	}
	ids := []int64{}
	if topic != nil {
		f, err := idList("user_id", "select user_id from actions where action_type = 'follow' and target_type = 'Topic' and target_id = $1 and user_type = 'User' order by id", topic.IP("id"))
		if err != nil {
			return err
		}
		ids = append(ids, f...)
	}
	f, err := idList("user_id", "select user_id from actions where action_type = 'follow' and target_type = 'User' and target_id = $1 and user_type = 'User' order by id", reply.IP("user_id"))
	if err != nil {
		return err
	}
	ids = append(ids, f...)
	if topic != nil {
		if u, ok := topic.I("user_id"); ok {
			ids = append(ids, u)
		}
	}
	mentioned := idsOf(reply.V("mentioned_user_ids"))
	author, hasAuthor := reply.I("user_id")
	seen := []int64{}
	for _, x := range ids {
		if !containsI(seen, x) && !(hasAuthor && x == author) && !containsI(mentioned, x) {
			seen = append(seen, x)
		}
	}
	n := now()
	for _, uid := range seen {
		if err := exec("insert into notifications (notify_type, target_type, target_id, second_target_type, second_target_id, actor_id, user_id, created_at, updated_at) values ('topic_reply','Reply',$1,'Topic',$2,$3,$4,$5,$5)",
			reply.IP("id"), reply.IP("topic_id"), reply.IP("user_id"), uid, n); err != nil {
			return err
		}
	}
	return nil
}
