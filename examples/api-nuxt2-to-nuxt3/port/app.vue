<template>
  <!-- Nuxt 2 rendered the loading bar and <div id="__layout"> around the layout (.nuxt/App.js); kept for the same tree. -->
  <AppLoading ref="loading" />
  <div id="__layout">
    <NuxtLayout>
      <NuxtPage role="main" />
    </NuxtLayout>
  </div>
</template>
