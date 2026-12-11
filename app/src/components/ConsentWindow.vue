<template>
  <div
    v-show="showConsentWindow"
    class="py-3 px-4"
    :style="{
      position: 'fixed',
      bottom: 0,
      backgroundColor: 'var(--bs-body-bg)',
      borderRadius: '20px 20px 0 0 ',
      boxShadow: 'var(--shadow-lg)',
      zIndex: 2,
    }"
  >
    <p>
      🍪
      <i18n-t keypath="consent.info-text">
        <router-link
          :to="{
            name: 'Datenschutz',
            params: { locale: $i18n.locale },
          }"
          >{{ $t("datenschutz.datenschutzerklaerung") }}</router-link
        >
      </i18n-t>
    </p>
    <BRow align-v="center">
      <BCol>
        <div class="d-grid gap-2">
          <BButton
            variant="success"
            :style="{ color: 'white' }"
            @click="consent"
          >
            {{ $t("consent.einwilligen") }}
          </BButton>
        </div>
      </BCol>
      <BCol cols="12" md="auto" class="text-center">
        <BButton variant="link" @click="closeWithoutConsent">
          {{ $t("consent.ablehnen") }}
        </BButton>
      </BCol>
    </BRow>
  </div>
</template>

<script lang="ts">
import Cookies from "js-cookie";
import { defineComponent } from "vue";
import { track } from "@/utils/matomoTracking";

const cookieName = "mtm_consent";
const dismissCookieName = "consent-dismissed";

/**
 * @module Component:ConsentWindow
 *
 * @vue-data {Boolean} showConsentWindow=false - Whether the consent window is visible.
 *
 * @example <ConsentWindow />
 */
export default defineComponent({
  name: "ConsentWindow",
  data: () => ({
    showConsentWindow: false,
  }),
  mounted() {
    if (localStorage.getItem("isTestEnvironment") !== "true") {
      const consent = Cookies.get(cookieName);
      if (!consent && consent != "false") {
        const dismissed = Cookies.get(dismissCookieName);
        if (!dismissed && dismissed != "false") this.showConsentWindow = true;
      } else {
        window._paq?.push(["rememberConsentGiven"]);
      }
    }
  },
  methods: {
    consent() {
      this.showConsentWindow = false;
      window._paq?.push(["rememberConsentGiven"]);
      track("navigation", "ConsentGiven");
    },
    closeWithoutConsent() {
      this.showConsentWindow = false;
      Cookies.set(dismissCookieName, "true", { expires: 1 });
      track("navigation", "ConsentDismissed");
    },
  },
});
</script>
