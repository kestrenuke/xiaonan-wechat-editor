<script setup lang="ts">
import { computed } from 'vue'
import type { Editor } from '@tiptap/vue-3'
import { AlertTriangle, CircleAlert, Info, LocateFixed, ShieldCheck } from '@lucide/vue'
import { checkArticleForPublish, type PublishIssue } from '../../services/publishCheck'
import { useArticleStore } from '../../composables/useArticleStore'

const props = defineProps<{ editor?: Editor }>()
const { article } = useArticleStore()
const issues = computed(() => checkArticleForPublish(article.value))
const errorCount = computed(() => issues.value.filter(issue => issue.severity === 'error').length)
const warningCount = computed(() => issues.value.filter(issue => issue.severity === 'warning').length)
function locate(issue: PublishIssue) {
  if (!props.editor || issue.nodeIndex === undefined) return
  const doc = props.editor.state.doc
  if (issue.nodeIndex >= doc.childCount) return
  let position = 0
  for (let index = 0; index < issue.nodeIndex; index += 1) position += doc.child(index).nodeSize
  props.editor.chain().focus().setNodeSelection(position).run()
}
</script>

<template>
  <details class="publish-check">
    <summary><span><ShieldCheck />发布前检查</span><b :class="{ error: errorCount }">{{ errorCount ? `${errorCount} 错误` : warningCount ? `${warningCount} 提醒` : '结构正常' }}</b></summary>
    <div class="check-body">
      <p class="check-intro">检查结构与兼容风险，不代表公众号后台或微信真机已通过。</p>
      <div class="check-list">
        <article v-for="issue in issues" :key="issue.id" :class="issue.severity">
          <CircleAlert v-if="issue.severity === 'error'" /><AlertTriangle v-else-if="issue.severity === 'warning'" /><Info v-else />
          <p>{{ issue.message }}</p>
          <button v-if="issue.nodeIndex !== undefined" type="button" :aria-label="`定位问题：${issue.message}`" title="定位到文章块" @click="locate(issue)"><LocateFixed /></button>
        </article>
      </div>
    </div>
  </details>
</template>

<style scoped>
.publish-check { border: 1px solid var(--border); border-radius: 9px; background: white; }
.publish-check > summary { display: flex; align-items: center; justify-content: space-between; padding: 10px; cursor: pointer; }
.publish-check > summary > span { display: flex; align-items: center; gap: 6px; font-size: 12px; font-weight: 650; }
.publish-check > summary svg { inline-size: 14px; color: var(--primary); }
.publish-check > summary b { padding: 3px 6px; border-radius: 5px; background: #eef8f2; color: #187057; font-size: 9px; font-weight: 500; }
.publish-check > summary b.error { background: #fff0f1; color: var(--danger); }
.check-body { padding: 0 9px 9px; }
.check-intro { margin: 0 0 9px; color: var(--text-faint); font-size: 9px; line-height: 1.6; }
.check-list { display: grid; gap: 6px; max-block-size: 330px; overflow-y: auto; }
.check-list article { display: flex; align-items: flex-start; gap: 6px; padding: 8px; border-radius: 6px; background: var(--surface-soft); }
.check-list article > svg { flex: 0 0 13px; inline-size: 13px; margin-block-start: 2px; color: #728096; }
.check-list article.warning { background: #fff7e8; }
.check-list article.warning > svg { color: #b07425; }
.check-list article.error { background: #fff0f1; }
.check-list article.error > svg { color: var(--danger); }
.check-list article p { flex: 1; margin: 0; color: var(--text-soft); font-size: 9px; line-height: 1.65; }
.check-list article button { display: grid; place-items: center; flex: 0 0 23px; block-size: 23px; padding: 0; border: 0; border-radius: 4px; background: rgb(255 255 255 / 75%); color: var(--primary); }
.check-list article button svg { inline-size: 12px; }
</style>
