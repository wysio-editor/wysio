<script setup lang="ts">
import { ref, shallowRef } from 'vue';
import { WysioEditor } from '@wysio/vue';
import type { Editor } from 'wysio';
import 'wysio/markdown';

const body = ref(
  '<h2>Hello from Vue</h2><p>This content is bound with <strong>v-model</strong>.</p>',
);
const notes = ref('# Notes\n\n- stored as *Markdown*');
const locale = ref<'en' | 'nl'>('en');
const editable = ref(true);
const editor = shallowRef<Editor | null>(null);
const words = ref(0);

const countWords = () => {
  words.value = editor.value?.getText().split(/\s+/).filter(Boolean).length ?? 0;
};

function onReady(instance: Editor) {
  editor.value = instance;
  countWords();
}

function loadSample() {
  body.value = '<h2>Sample</h2><ul><li><p>Replaced from outside</p></li></ul>';
}
</script>

<template>
  <header class="bar">
    <h1>Wysio Editor <small>Vue 3</small></h1>
    <div class="controls">
      <label
        >Language
        <select v-model="locale">
          <option value="en">English</option>
          <option value="nl">Nederlands</option>
        </select>
      </label>
      <label class="toggle"><input v-model="editable" type="checkbox" /> Editable</label>
      <a href="./">Plain JS demo</a>
    </div>
  </header>
  <main>
    <section>
      <h2>&lt;WysioEditor v-model="body" /&gt;</h2>
      <WysioEditor
        v-model="body"
        :locale="locale"
        :editable="editable"
        placeholder="Start writing…"
        :options="{ sticky: true }"
        @ready="onReady"
        @update:model-value="countWords"
      />
      <div class="form-actions">
        <button type="button" @click="loadSample">Load sample</button>
        <span data-testid="word-count">{{ words }} words</span>
      </div>
      <pre role="region" tabindex="0" aria-label="v-model value" data-testid="vue-model">{{
        body
      }}</pre>
    </section>
    <section>
      <h2>format="markdown"</h2>
      <label for="vue-notes" class="field-label">Notes (Markdown)</label>
      <WysioEditor
        id="vue-notes"
        v-model="notes"
        :min-height="120"
        format="markdown"
        :plugins="['markdown']"
        :toolbar="['heading', '|', 'bold', 'italic', '|', 'bulletList', 'link']"
        :locale="locale"
      />
      <pre
        role="region"
        tabindex="0"
        aria-label="Markdown v-model value"
        data-testid="vue-markdown"
        >{{ notes }}</pre>
    </section>
  </main>
</template>
