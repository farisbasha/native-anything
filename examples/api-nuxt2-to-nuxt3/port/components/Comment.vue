<template>
  <li v-if="comment && comment.user" class="comment">
    <div class="by">
      <AppLink :to="'/user/' + comment.user">
        <!-- Vue 2 kept the space after the name inside the underlined link; Vue 3 trims it (comp.03) -->
        {{ `${comment.user} ` }}
      </AppLink>
      {{ timeAgo(comment.time) }} ago
    </div>
    <div class="text" v-html="comment.content" />
    <div v-if="comment.comments && comment.comments.length" :class="{ open }" class="toggle">
      <a @click="open = !open">{{ open ? '[-]' : '[+] ' + pluralize(comment.comments.length) + ' collapsed' }}
      </a>
    </div>
    <ul v-show="open" class="comment-children">
      <CommentItem v-for="childComment in comment.comments" :key="childComment.id" :comment="childComment" />
    </ul>
  </li>
</template>

<script setup>
// components/Comment.vue of the original: a recursive component. It rendered itself as <comment> by its name; in a Vue 3
// template `comment` resolves to Vue's built-in Comment node and renders `<!---->`, so it imports itself (comp.01).
import CommentItem from './Comment.vue'

defineOptions({ name: 'Comment' })
defineProps({
  comment: {
    type: Object,
    required: true,
  },
})
const open = ref(true)
const pluralize = (n) => n + (n === 1 ? ' reply' : ' replies')
</script>

<style lang="stylus">
.comment-children {
  .comment-children {
    margin-left: 1.5em;
  }
}

.comment {
  border-top: 1px solid #eee;
  position: relative;

  .by, .text, .toggle {
    font-size: 0.9em;
    margin: 1em 0;
  }

  .by {
    color: #222;

    a {
      color: #222;
      text-decoration: underline;
    }
  }

  .text {
    overflow-wrap: break-word;

    a:hover {
      color: #111;
    }

    pre {
      white-space: pre-wrap;
    }
  }

  .toggle {
    background-color: #fffbf2;
    padding: 0.3em 0.5em;
    border-radius: 4px;

    a {
      color: #222;
      cursor: pointer;
    }

    &.open {
      padding: 0;
      background-color: transparent;
      margin-bottom: -0.5em;
    }
  }
}
</style>
