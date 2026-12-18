<template>
  <div class="home page">
    <h1>{{ msg }}</h1>
    <button @click="isShownModal = true">show modal</button>
    <button @click="showToast">show toast</button>
    <UiModal closeOnOverlay v-model:show="isShownModal">
      <div class="some-modal-content">
        hi here
        <div class="buttons">
          <button @click="submitModalHandler">ok</button>
        </div>
      </div>
    </UiModal>

    <UiBaseIcon width="40px" height="40px" color="blue" iconName="done" @click="onClickIcon"/>

    <UiInputText
      v-model="msg"
      placeholder="Enter message"
      label="Enter message"
      someHelloProp="hello"
      @blur="onBlur"
      @keyup.enter="onEnter"
      @keyup.esc="onEsc"
      :error="inputError">
      <template #before>
        <div>
          <UiBaseIcon iconName="done"/>
        </div>
      </template>
      <template #after>
        <div>
          <UiBaseIcon iconName="write"/>
        </div>
      </template>
      <template #bottom>
        <div>This is very important description</div>
      </template>
    </UiInputText>

    <UiCheckbox value="hello checkbox" v-model="checkboxState"/>

    <br><br>
    <UiPaginationOffset v-model:offset="pagination.offset" :limit="pagination.limit" :total="pagination.total"/>

  </div>
</template>

<script setup>
import { reactive, ref } from 'vue'

import { useToastStore } from '@/store'

import UiModal from '@/components/UiModal.vue'
import UiBaseIcon from '@/components/icons/UiBaseIcon.vue'
import UiInputText from '@/components/UiInputText.vue'
import UiCheckbox from '@/components/UiCheckbox.vue'
import UiPaginationOffset from '../components/UiPaginationOffset.vue'

defineOptions({ name: 'IndexPage' })

const toastStore = useToastStore()

const msg = ref('Welcome to Index!!!')
const isShownModal = ref(false)
const inputError = ref(false)
const checkboxState = ref(false)

const pagination = reactive({
  limit: 20,
  offset: 0,
  total: 60
})

function showToast () {
  console.log('aaa')
  toastStore.NEW({ type: 'success', message: 'hello' })
}
function submitModalHandler () {
  // some logic
  isShownModal.value = false
}
function onBlur () {
  console.log('onBlur!!!')
}
function onEnter () {
  console.log('onEnter!!!')
}
function onEsc () {
  console.log('onEsc!!!')
}
function onClickIcon () {
  console.log('onClickIcon!!!!')
}
</script>

<style lang="scss" scoped>
.some-modal-content {
  min-width: 400px;
  padding: 25px;

  .buttons button {
    padding: 10px;
    margin: 10px;
  }
}
</style>
