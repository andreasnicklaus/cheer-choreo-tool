<template>
  <BContainer class="text-center" data-view>
    <vue-html2pdf
      ref="html2pdf"
      :show-layout="false"
      :float-layout="true"
      :enable-download="true"
      :preview-modal="true"
      :filename="choreo?.name || 'Countsheet'"
      :pdf-quality="2"
      :manual-pagination="true"
      pdf-format="a4"
      pdf-orientation="portrait"
      pdf-content-width="700px"
      :html-to-pdf-options="{
        margin: [15, 10],
        filename: choreo?.name ? choreo.name + '.pdf' : 'Countsheet.pdf',
      }"
      @before-download="onBeforeDownload"
      @has-downloaded="onHasDownloaded"
    >
      <template #pdf-content>
        <section>
          <div v-for="(split, i) in hitSplits" :key="split.startIndex">
            <BRow
              :ref="(el) => setCountSheetInfoRef(el, split.startIndex)"
              align-h="between"
              align-v="center"
              class="mb-2"
            >
              <BCol v-if="includeChoreoName" cols="auto">
                {{ choreo?.name }}
              </BCol>
              <BCol v-if="includeTeamName" cols="auto">
                {{ choreo?.SeasonTeam?.Team?.name }}
              </BCol>
              <BCol v-if="includeDate" cols="auto">
                {{ new Date(date!).toLocaleDateString("de-de") }}
              </BCol>
              <BCol v-if="includeLogo" cols="auto">
                <img
                  :src="currentClubLogoBlob"
                  alt=""
                  height="60"
                  :style="{ maxWidth: '200px' }"
                />
              </BCol>
              <BCol
                v-if="
                  includeMemberNames &&
                  includedMembers.length > 0 &&
                  includedMembers.length < teamMembers.length
                "
                cols="auto"
                class="text-start"
              >
                {{
                  teamMembers
                    .filter((m) => includedMembers.includes(m.id))
                    .map((m) => m.nickname || m.name)
                    .join(", ")
                }}
              </BCol>
            </BRow>
            <CountSheet
              :ref="(el) => setCountSheetRef(el, split.startIndex)"
              :count="-1"
              :start-count="split.startIndex"
              :choreo="
                choreo
                  ? ({
                      ...choreo,
                      counts: split.nItems,
                      Hits: (choreo.Hits || []).filter(
                        (h) =>
                          (!h.Members ||
                            h.Members.length == 0 ||
                            h.Members.length == teamMembers.length ||
                            h.Members.some((m) =>
                              includedMembers.includes(m.id)
                            )) &&
                          h.count >= split.startIndex &&
                          h.count <= split.startIndex + split.nItems
                      ),
                    } as Choreo)
                  : undefined
              "
              :sticky-header="false"
              :font-size="12"
              :fixed="true"
            />
            <p class="text-center">{{ i + 1 }} / {{ hitSplits.length }}</p>
            <div class="html2pdf__page-break" />
          </div>
        </section>
      </template>
    </vue-html2pdf>

    <BCard
      class="text-start mb-4"
      :title="$t('pdf.countsheet-zusammenstellen')"
    >
      <BCardSubtitle v-if="choreo">
        <p class="m-0">
          {{ $t("video-export-comp.ausgewaehlte-choreo") }}: {{ choreo.name }}
        </p>
        <p class="m-0">
          {{ $t("team", 1) }}: {{ choreo.SeasonTeam?.Team?.name }} ({{
            choreo.SeasonTeam?.Season?.name
          }})
        </p>
      </BCardSubtitle>
      <BCardSubtitle v-else :style="{ height: '38.38px' }">
        {{ $t("pdf.choreo-laedt") }}
      </BCardSubtitle>
      <BCardBody>
        <BRow :style="{ rowGap: '16px' }">
          <BCol md="6" cols="12">
            <BFormGroup
              :description="$t('pdf.das-datum-auf-das-countsheet-schreiben')"
              :state="dateIsValid"
              :invalid-feedback="dateStateFeedback"
            >
              <BFormCheckbox v-model="includeDate">
                {{ $t("pdf.datum-anzeigen") }}
              </BFormCheckbox>
              <BFormInput
                v-model="date"
                type="date"
                :disabled="!includeDate"
                :state="dateIsValid"
              />
            </BFormGroup>
            <BFormGroup
              :description="
                $t('pdf.den-team-namen-auf-das-countsheet-schreiben')
              "
            >
              <BFormCheckbox v-model="includeTeamName">
                {{ $t("pdf.team-name-anzeigen") }}
              </BFormCheckbox>
            </BFormGroup>
            <BFormGroup
              :description="
                $t('pdf.den-choreo-namen-auf-das-countsheet-schreiben')
              "
            >
              <BFormCheckbox v-model="includeChoreoName">
                {{ $t("pdf.choreo-name-anzeigen") }}
              </BFormCheckbox>
            </BFormGroup>
            <BFormGroup
              :description="
                $t('pdf.die-namen-der-teilnehmer-auf-das-countsheet-schreiben')
              "
            >
              <BFormCheckbox v-model="includeMemberNames">
                {{ $t("pdf.teilnehmer-namen-anzeigen") }}
              </BFormCheckbox>
            </BFormGroup>
            <BFormGroup
              :disabled="!currentClub?.logoExtension"
              :description="
                $t('pdf.zeige-das-logo-deines-vereins-auf-dem-countsheet-an')
              "
            >
              <BFormCheckbox v-model="includeLogo">
                {{ $t("pdf.vereinslogo-anzeigen") }}
              </BFormCheckbox>
            </BFormGroup>
            <BAvatar
              v-if="currentClub?.logoExtension"
              size="60px"
              :src="currentClubLogoBlob"
              :disabled="!includeLogo"
            >
              <IBiHouseFill v-if="!currentClubLogoBlob" font-scale="1.5" />
            </BAvatar>
          </BCol>
          <BCol md="6" cols="12" class="mb-3">
            <BPlaceholderWrapper
              :loading="
                !choreo || !choreo.SeasonTeam?.Team || !choreo.Participants
              "
            >
              <template #loading>
                <BPlaceholder
                  v-for="(_, i) in Array(3)"
                  :key="i"
                  animation="wave"
                ></BPlaceholder>
              </template>
              <BFormGroup
                :description="$t('pdf.fuer-wen-ist-das-countsheet')"
                :state="includedMembersIsValid"
                :invalid-feedback="includedMembersStateFeedback"
              >
                <BButtonGroup class="mb-2">
                  <BButton
                    variant="light"
                    :disabled="includedMembers.length == teamMembers.length"
                    @click="
                      () => (includedMembers = teamMembers.map((m) => m.id))
                    "
                  >
                    <IBiCheckAll />
                    {{ $t("alle-auswaehlen") }}
                  </BButton>
                  <BButton
                    variant="light"
                    :disabled="includedMembers.length == 0"
                    @click="() => (includedMembers = [])"
                  >
                    <IBiSlash />
                    {{ $t("keine-auswaehlen") }}
                  </BButton>
                </BButtonGroup>
                <BFormCheckboxGroup
                  v-model="includedMembers"
                  :style="{ columnCount: $store.state.isMobile ? 1 : 2 }"
                  stacked
                  :options="
                    teamMembers.map((m) => ({
                      text: m.name,
                      value: m.id,
                    }))
                  "
                />
              </BFormGroup>
            </BPlaceholderWrapper>
          </BCol>
          <BCol>
            <BAlert
              variant="warning"
              :show="
                !!(
                  choreo &&
                  includeMemberNames &&
                  includedMembers.length >= teamMembers.length
                )
              "
            >
              {{ $t("pdf.alle-namen-warnung") }}
            </BAlert>
          </BCol>
        </BRow>
      </BCardBody>
      <template #footer>
        <div v-if="loading" class="text-center">
          <BSpinner />
          <p>{{ slogan || $t("pdf.choreo-wird-geladen") }}</p>
        </div>
        <div v-else class="d-grid">
          <BButton
            variant="success"
            :disabled="includedMembers.length == 0"
            @click="generatePdf"
          >
            <IBiFilePdf />
            {{ $t("pdf.pdf-generieren") }}
          </BButton>
        </div>
      </template>
    </BCard>

    <LoadingModal
      ref="loadingModal"
      :description="$t('pdf.pdf-wird-generiert')"
    />
  </BContainer>
</template>

<script lang="ts">
import { useHead } from "@unhead/vue";
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import CountSheet from "@/components/CountSheet.vue";
import LoadingModal from "@/components/modals/LoadingModal.vue";
import AuthService from "@/services/AuthService";
import ChoreoService from "@/services/ChoreoService";
import ClubService from "@/services/ClubService";
import type { Choreo, Member, Club } from "@/types";
import VueHtml2pdf from "vue3-html2pdf";
import { defineComponent } from "vue";
import MessagingService from "@/services/MessagingService";
import { track } from "@/utils/matomoTracking";

/**
 * @vue-data {Object|null} user=null - The currently logged-in user.
 * @vue-data {String|null} choreoId - The ID of the choreo to load.
 * @vue.data {Object|null} choreo=null - The loaded choreo object.
 * @vue-data {Array} teamMembers - The list of team members for the choreo.
 * @vue-data {Array} hitSplits - The splits of the counts for the choreo.
 * @vue-data {Number} sloganIndex=0 - The index of the current slogan.
 * @vue-data {Interval|null} sloganInterval=null - Interval for changing slogans.
 * @vue-data {Boolean} includeDate=true - Whether to include the date on the PDF.
 * @vue-data {Boolean} includeTeamName=true - Whether to include the team name on the PDF.
 * @vue-data {Boolean} includeChoreoName=true - Whether to include the choreo name on the PDF.
 * @vue-data {Boolean} includeMemberNames=false - Whether to include member names on the PDF.
 * @vue-data {Array} includedMembers - The IDs of members to include in the PDF.
 * @vue-data {Boolean} includeLogo=true - Whether to include the club logo on the PDF.
 * @vue-data {Boolean} loading=true - Whether the PDF is currently loading.
 * @vue-data {String} date - The date to include on the PDF, formatted as YYYY-MM-DD.
 * @vue-data {Blob|null} currentClubLogoBlob=null - The blob URL of the current club's logo.
 *
 * @vue-computed {Object|null} currentClub - The current club of the user, based on the store's club ID.
 * @vue-computed {string[]} slogans - An array of slogans to display while loading the PDF.
 * @vue-computed {string} slogan - The current slogan to display, based on the slogan index.
 * @vue-computed {Boolean} dateIsValid - Whether the selected date is valid.
 * @vue-computed {String|null} dateStateFeedback - Feedback message for the date input.
 * @vue-computed {Boolean} includedMembersIsValid - Whether at least one member is included in the PDF.
 * @vue-computed {String|null} includedMembersStateFeedback - Feedback message for the included members input.
 *
 * @vue-computed {MetaInfo} metaInfo
 */

export default defineComponent({
  name: "PdfView",
  components: { CountSheet, VueHtml2pdf, LoadingModal },
  setup() {
    const { t } = useI18n();
    return { t };
  },
  data() {
    return {
      user: null as
        | (import("@/types").User & {
            Clubs?: Array<import("@/types").Club & { logoExtension?: string }>;
          })
        | null,
      choreoId: null as string | null,
      choreo: null as
        | (Choreo & {
            Hits?: {
              id: string;
              name: string;
              count: number;
              Members?: { id: string; name: string; nickname?: string }[];
            }[];
          })
        | null,
      teamMembers: [] as Member[],
      hitSplits: [] as { startIndex: number; nItems: number }[],
      sloganIndex: 0,
      sloganInterval: null as ReturnType<typeof setInterval> | null,
      includeDate: true,
      includeTeamName: true,
      includeChoreoName: true,
      includeMemberNames: false,
      includedMembers: [] as string[],
      includeLogo: true,
      loading: true,
      date: new Date().toISOString().split("T")[0] as string,
      currentClubLogoBlob: undefined as string | undefined,
      countSheetRefs: {} as Record<number, any>,
      countSheetInfoRefs: {} as Record<number, any>,
      savedTheme: null as string | null,
    };
  },
  computed: {
    currentClub() {
      return this.user?.Clubs?.find((c) => c.id == this.$store.state.clubId);
    },
    slogans() {
      return [
        this.$t("loading-slogans.schuhe-werden-gebunden"),
        this.$t("loading-slogans.haare-werden-geflochten"),
        this.$t("loading-slogans.schleifen-werden-gerichtet"),
        this.$t("loading-slogans.maskottchen-wird-hingelegt"),
        this.$t("loading-slogans.1-3-5-7"),
        this.$t("loading-slogans.dehnen"),
        this.$t("loading-slogans.uniformen-werden-sortiert"),
        this.$t("loading-slogans.tabelle-wird-gemalt"),
        this.$t("loading-slogans.eintraege-werden-geschrieben"),
        this.$t("loading-slogans.schminke-wird-aufgetragen"),
        this.$t("loading-slogans.zopf-wird-gebunden"),
      ];
    },
    slogan() {
      return this.slogans[this.sloganIndex];
    },
    dateIsValid() {
      return (
        !this.includeDate ||
        (Boolean(this.date) && Boolean(new Date(this.date!)))
      );
    },
    dateStateFeedback(): string | undefined {
      if (!this.includeDate) return undefined;
      if (Boolean(this.date) && Boolean(new Date(this.date!)))
        return this.$t("erforderlich");
      return undefined;
    },
    includedMembersIsValid() {
      return this.includedMembers.length > 0;
    },
    includedMembersStateFeedback(): string | undefined {
      if (this.includedMembers.length <= 0)
        return this.$t("pdf.min-teilnehmer-erforderlich");
      return undefined;
    },
  },
  mounted() {
    useHead({
      title: computed(
        () =>
          `${this.choreo?.name || this.t("pdf.laedt-choreo")} - ${this.t(
            "pdf.PDF"
          )}`
      ),
      meta: [
        {
          name: "description",
          content: computed(() => this.t("meta.pdfView.description")),
        },
        {
          name: "twitter:description",
          content: computed(() => this.t("meta.pdfView.description")),
        },
        {
          property: "og:description",
          content: computed(() => this.t("meta.pdfView.description")),
        },
        {
          property: "og:title",
          content: computed(
            () =>
              `${
                this.choreo?.name || this.t("pdf.laedt-choreo")
              } - ${this.t("pdf.PDF")} - ${this.t(
                "general.ChoreoPlaner"
              )} | ${this.t("meta.defaults.title")}`
          ),
        },
        {
          name: "twitter:title",
          content: computed(
            () =>
              `${
                this.choreo?.name || this.t("pdf.laedt-choreo")
              } - ${this.t("pdf.PDF")} - ${this.t(
                "general.ChoreoPlaner"
              )} | ${this.t("meta.defaults.title")}`
          ),
        },
      ],
    });
    this.loadUserInfo();
    this.choreoId = this.$route.params.choreoId as string;
    this.loadChoreo();
    this.sloganInterval = setInterval(() => {
      this.sloganIndex = Math.floor(Math.random() * this.slogans.length);
    }, 3000) as unknown as ReturnType<typeof setInterval>;
  },
  methods: {
    setCountSheetRef(el: any, startIndex: number) {
      if (el) {
        this.countSheetRefs[startIndex] = el;
      }
    },
    setCountSheetInfoRef(el: any, startIndex: number) {
      if (el) {
        this.countSheetInfoRefs[startIndex] = el;
      }
    },
    loadChoreo() {
      ChoreoService.getById(this.choreoId!).then((choreo) => {
        this.choreo = choreo as Choreo & {
          Hits?: {
            id: string;
            name: string;
            count: number;
            Members?: { id: string; name: string; nickname?: string }[];
          }[];
        };
        // Choreo.Participants are returned from the API as Member instances
        // with a nested ChoreoParticipation (the join table). Cast to Participant
        // (Member & { ChoreoParticipation }) and then treat as Member[] where needed.
        this.teamMembers = choreo.Participants || [];
        this.includedMembers = (choreo.Participants || []).map((m) => m.id);
        this.calculateHitSplits().then(() => {
          if (this.sloganInterval) clearInterval(this.sloganInterval!);
          this.loading = false;
        });
      });
    },
    loadUserInfo() {
      return AuthService.getUserInfo().then((user: any) => {
        this.user = user;
        this.includeLogo = Boolean(this.currentClub?.logoExtension);
        this.loadClubLogo();
      });
    },
    generatePdf() {
      this.sloganIndex = Math.floor(Math.random() * this.slogans.length);

      this.savedTheme = document.documentElement.getAttribute("data-bs-theme");
      document.documentElement.setAttribute("data-bs-theme", "light");

      (this.$refs.loadingModal as any).open();

      setTimeout(() => {
        this.calculateHitSplits()
          .then(() => {
            (this.$refs.loadingModal as any).close();
            clearInterval(this.sloganInterval!);
            return Promise.resolve().then(() =>
              (this.$refs.html2pdf as any).generatePdf()
            );
          })
          .catch((e: unknown) => {
            (this.$refs.loadingModal as any).close();
            clearInterval(this.sloganInterval!);
            if (this.savedTheme) {
              document.documentElement.setAttribute(
                "data-bs-theme",
                this.savedTheme
              );
              this.savedTheme = null;
            }
            track("export", "PdfExportFailed");
            console.error("PDF export failed", e);
            MessagingService.showError(
              this.$t("errors.unerwarteter-fehler"),
              this.$t("fehler")
            );
          });
      }, 500);
    },
    onBeforeDownload() {},
    onHasDownloaded() {
      track("export", "PdfExported");
      if (this.savedTheme) {
        document.documentElement.setAttribute("data-bs-theme", this.savedTheme);
        this.savedTheme = null;
      }
    },
    async calculateHitSplits() {
      let startIndex = 0;
      let nItems = 8;

      let confirmedHitSplits: { startIndex: number; nItems: number }[] = [];

      while (startIndex + nItems <= this.choreo!.counts) {
        this.hitSplits = [
          ...confirmedHitSplits,
          {
            startIndex,
            nItems,
          },
        ];

        const [height, infoHeight] = await new Promise<[number, number]>(
          (resolve, reject) => {
            this.$nextTick(() => {
              // Give slot content time to render and populate refs
              setTimeout(() => {
                const countSheetSplit = this.countSheetRefs[startIndex];
                const countSheetSplitInfo = this.countSheetInfoRefs[startIndex];

                if (!countSheetSplit || !countSheetSplitInfo) {
                  console.error("Refs not found for startIndex:", startIndex, {
                    countSheetSplit,
                    countSheetSplitInfo,
                    availableCountSheetRefs: Object.keys(this.countSheetRefs),
                    availableInfoRefs: Object.keys(this.countSheetInfoRefs),
                  });
                  return reject(
                    new Error(
                      `Required refs not found for startIndex ${startIndex}. PDF generation cannot continue.`
                    )
                  );
                }

                resolve([
                  countSheetSplit.$el.clientHeight,
                  countSheetSplitInfo.$el.clientHeight,
                ]);
              }, 200);
            });
          }
        );

        const maxHeight = 950 - infoHeight;

        if (height < maxHeight) {
          nItems += 8;
        } else {
          confirmedHitSplits.push({ startIndex, nItems: nItems - 8 });

          startIndex = startIndex + nItems - 8;
          nItems = 8;
        }
      }

      const lastElement = this.hitSplits.sort(
        (a, b) => b.startIndex - a.startIndex
      )[0]!;
      lastElement.nItems = this.choreo!.counts - lastElement.startIndex;

      this.hitSplits = this.hitSplits.sort(
        (a, b) => a.startIndex - b.startIndex
      );
    },
    loadClubLogo() {
      if (this.currentClub?.logoExtension == null)
        this.currentClubLogoBlob = undefined;
      else
        ClubService.getClubLogo(this.currentClub.id).then((response) => {
          this.currentClubLogoBlob = URL.createObjectURL(response);
        });
    },
  },
});
</script>
