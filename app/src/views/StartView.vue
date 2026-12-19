<template>
  <BContainer id="startView" data-view>
    <h1>{{ $t("start.title") }}</h1>

    <!-- TOOLBAR: search + creation actions -->
    <BRow class="mb-4 align-items-center justify-content-between gap-4">
      <BCol class="mb-2 mb-md-0" cols="12" xxl="6">
        <BInputGroup>
          <BFormInput
            v-model="searchTerm"
            data-testid="start-search"
            :placeholder="$t('suchen')"
            type="search"
          />
          <template #append>
            <BButton
              data-testid="start-search-clear"
              :disabled="!searchTerm"
              @click="() => (searchTerm = '')"
            >
              <IBiX />
            </BButton>
          </template>
        </BInputGroup>
      </BCol>
      <BCol cols="auto" class="mt-2 mt-md-0">
        <BRow class="gap-2" no-gutters>
          <BCol cols="auto">
            <BButton
              data-testid="start-add-team"
              variant="outline-secondary"
              :disabled="!$store.state.clubId"
              @click="openCreateTeamModal"
            >
              <IBiPlus class="me-1" />
              {{ $t("start.team-hinzufuegen") }}
            </BButton>
          </BCol>
          <BCol cols="auto">
            <BButton
              data-testid="start-add-season"
              variant="outline-secondary"
              :disabled="teams.length == 0"
              @click="() => openCreateSeasonModal()"
            >
              <IBiPlus class="me-1" />
              {{ $t("start.saison-anfangen") }}
            </BButton>
          </BCol>
          <BCol cols="auto">
            <BButton
              data-testid="start-add-choreo"
              variant="outline-secondary"
              :disabled="teams.length == 0"
              @click="() => openCreateChoreoModal()"
            >
              <IBiPlus class="me-1" />
              {{ $t("start.choreo-hinzufuegen") }}
            </BButton>
          </BCol>
        </BRow>
      </BCol>
    </BRow>

    <!-- SEASON SECTIONS WITH CHOREO CARDS -->
    <BPlaceholderWrapper :loading="loading">
      <template #loading>
        <div
          v-for="(_, ix) in Array(2)"
          :key="`sectionSkeleton-${ix}`"
          class="mb-5"
        >
          <div class="d-flex justify-content-between align-items-center mb-3">
            <BPlaceholder animation="wave" width="30%" size="lg" />
            <BPlaceholder animation="wave" width="140px" />
          </div>
          <BRow class="g-3">
            <BCol
              v-for="(_card, j) in Array(3)"
              :key="`cardSkeleton-${ix}-${j}`"
              cols="12"
              md="6"
              lg="4"
              xxl="3"
            >
              <BCard class="h-100">
                <BPlaceholder animation="wave" width="60%" size="lg" />
                <BPlaceholder animation="wave" width="40%" class="my-2" />
                <BPlaceholder animation="wave" width="80%" />
              </BCard>
            </BCol>
          </BRow>
        </div>
      </template>
      <template #default>
        <BCard
          v-if="teams.length == 0"
          :title="$t('start.hier-kannst-du-noch-nichts-finden')"
          class="mt-3"
        >
          <BCardText>
            {{ $t("start.noch-kein-team-angelegt") }}
          </BCardText>
        </BCard>

        <div
          v-else-if="searchTerm && sections.length == 0"
          data-testid="start-no-search-results"
          class="text-center text-muted my-5"
        >
          <p class="mb-0">
            {{ $t("start.keine-treffer", { searchTerm }) }}
          </p>
        </div>

        <section
          v-for="section in sections"
          :key="section.seasonId"
          data-testid="start-season-section"
          class="mb-5"
        >
          <div
            class="d-flex justify-content-between align-items-center mb-3 gap-4"
          >
            <p data-testid="start-season-heading" class="mb-0 text-muted">
              {{ section.seasonName }}
            </p>
            <BCol>
              <hr />
            </BCol>
            <BButton
              data-testid="start-add-choreo-to-season"
              size="sm"
              variant="link-secondary"
              @click="
                () =>
                  openCreateChoreoModal(
                    section.choreos[0]?.teamId,
                    section.seasonId
                  )
              "
            >
              <IBiPlusSquare class="me-1" />
              {{ $t("start.choreo-hinzufuegen") }}
            </BButton>
          </div>
          <BRow class="g-3">
            <BCol
              v-for="choreo in section.choreos"
              :key="choreo.id"
              cols="12"
              md="6"
              lg="4"
              xxl="3"
            >
              <router-link
                :to="{
                  name: 'Choreo',
                  params: {
                    choreoId: choreo.id,
                    locale: $i18n.locale,
                  },
                }"
                class="text-body text-decoration-none"
              >
                <BCard
                  data-testid="start-choreo-card"
                  class="h-100 choreo-card"
                  body-class="d-flex flex-column h-100"
                >
                  <div
                    class="d-flex justify-content-between align-items-start gap-2 mb-2"
                  >
                    <h4 class="mb-0">{{ choreo.name }}</h4>
                    <BBadge
                      :class="teamBadgeClass(choreo.teamId)"
                      class="flex-shrink-0"
                    >
                      {{ choreo.teamName }}
                    </BBadge>
                  </div>
                  <div
                    class="d-flex justify-content-between align-items-end gap-1 mt-1"
                  >
                    <div>
                      <p
                        v-if="
                          accessSharingEnabled &&
                          me &&
                          choreo.UserId &&
                          me.id != choreo.UserId
                        "
                        class="mb-1 text-muted small"
                      >
                        {{ $t("general.shared-with-you-by") }}
                        {{ choreo.User?.username }}
                      </p>
                      <p class="mb-0 counts">
                        {{ Math.floor(choreo.counts / 8) }}
                        {{ $t("achter", Math.floor(choreo.counts / 8)) }}
                        {{
                          choreo.counts % 8 > 0 ? `+ ${choreo.counts % 8}` : ""
                        }}
                      </p>
                    </div>
                    <BButtonGroup>
                      <BButton
                        v-if="canEditChoreo(choreo)"
                        v-b-tooltip:hover="$t('start.video-erstellen')"
                        variant="light"
                        size="sm"
                        :to="{
                          name: 'Video',
                          params: {
                            choreoId: choreo.id,
                            locale: $i18n.locale,
                          },
                        }"
                        @click.stop
                      >
                        <IBiFilm />
                      </BButton>
                      <BButton
                        v-if="canEditChoreo(choreo)"
                        v-b-tooltip:hover="$t('start.pdf-erstellen')"
                        variant="light"
                        size="sm"
                        :to="{
                          name: 'PDF',
                          params: {
                            choreoId: choreo.id,
                            locale: $i18n.locale,
                          },
                        }"
                        @click.stop
                      >
                        <IBiFilePdf />
                      </BButton>
                      <BButton
                        v-if="canEditChoreo(choreo)"
                        variant="outline-primary"
                        size="sm"
                        :to="{
                          name: 'Choreo',
                          params: {
                            choreoId: choreo.id,
                            locale: $i18n.locale,
                          },
                        }"
                        @click.stop
                      >
                        <IBiPen />
                      </BButton>
                      <BButton
                        v-if="canDeleteChoreo(choreo)"
                        variant="outline-danger"
                        size="sm"
                        href="#"
                        @click.stop.prevent="deleteChoreo(choreo.id)"
                      >
                        <IBiTrash />
                      </BButton>
                    </BButtonGroup>
                  </div>
                </BCard>
              </router-link>
            </BCol>
          </BRow>
        </section>
      </template>
    </BPlaceholderWrapper>

    <CreateClubModal
      ref="createClubModal"
      :me="me"
      :prevent-closing="true"
      @club-created="onClubCreated"
    />

    <CreateChoreoModal
      ref="createChoreoModal"
      :teams="teams"
      :me="me"
      @add-choreo="addChoreo"
    />

    <CreateTeamModal
      ref="createTeamModal"
      :me="me"
      @team-created="onTeamCreated"
    />

    <CreateSeasonModal
      ref="createSeasonModal"
      :teams="teams"
      :me="me"
      @season-team-created="onSeasonTeamCreation"
    />

    <DeleteChoreoModal
      ref="deleteChoreoModal"
      :choreo-id="deleteChoreoId"
      @choreo-deleted="onChoreoDeleted"
    />
  </BContainer>
</template>

<script lang="ts">
import { useHead } from "@unhead/vue";
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import CreateChoreoModal from "@/components/modals/CreateChoreoModal.vue";
import CreateClubModal from "@/components/modals/CreateClubModal.vue";
import CreateSeasonModal from "@/components/modals/CreateSeasonModal.vue";
import CreateTeamModal from "@/components/modals/CreateTeamModal.vue";
import DeleteChoreoModal from "@/components/modals/DeleteChoreoModal.vue";
import ClubService from "@/services/ClubService";
import { canWrite, canDelete } from "@/utils/permissions";
import {
  searchChoreos,
  groupChoreosBySeason,
  type SearchableChoreo,
  type SeasonSection,
} from "@/utils/choreoSearch";
import FeatureFlagService, {
  FeatureFlagKeys,
} from "@/services/FeatureFlagService";
import { error } from "@/utils/logging";
import ERROR_CODES from "@/utils/error_codes";
import { defineComponent } from "vue";
import { OwnerAccess } from "@/types";

interface ChoreoData {
  id: string;
  name: string;
  counts: number;
  createdAt?: string;
  UserId?: string;
  User?: { id: string; username?: string };
}

/** A choreo enriched with its team and season for display, search and grouping */
interface ChoreoListItem extends SearchableChoreo, ChoreoData {
  teamId: string;
}

interface SeasonData {
  id: string;
  name: string;
  year: number;
}

interface SeasonTeamData {
  id: string;
  SeasonID: string;
  Season: SeasonData;
  Choreos: ChoreoData[];
}

interface TeamData {
  id: string;
  name: string;
  SeasonTeams: SeasonTeamData[];
}

interface ClubData {
  id: string;
  name: string;
  Teams: TeamData[];
}

/**
 * @vue-data {Object|null} club=null - The currently active club, or null if no club is selected.
 * @vue-data {Array} teams - List of teams in the club, sorted by name.
 * @vue-data {string} searchTerm="" - Fuzzy search term filtering the choreo cards.
 * @vue-data {boolean} loading=true - Whether the data is currently loading.
 * @vue-data {boolean} accessSharingEnabled=true - Whether the access sharing feature flag is enabled.
 * @vue-data {string|undefined} deleteChoreoId - ID of the choreo queued for deletion.
 *
 * @vue-computed {Array} choreos - All choreos of the club enriched with team and season fields.
 * @vue-computed {Array} sections - Search-filtered choreos grouped into season sections, newest season first.
 *
 * @vue-computed {MetaInfo} metaInfo
 */
export default defineComponent({
  name: "StartView",
  components: {
    CreateChoreoModal,
    CreateTeamModal,
    CreateClubModal,
    CreateSeasonModal,
    DeleteChoreoModal,
  },
  setup() {
    const { t } = useI18n();
    return { t };
  },
  data: () => ({
    club: null as ClubData | null,
    teams: [] as TeamData[],
    searchTerm: "",
    loading: true,
    accessSharingEnabled: true,
    deleteChoreoId: undefined as string | undefined,
  }),
  computed: {
    owners(): OwnerAccess[] {
      return this.$store.state.owners;
    },
    me(): { id: string; username?: string } | undefined {
      return this.$store.state.me ?? undefined;
    },
    canEditChoreo(): (choreo: ChoreoData) => boolean {
      return (choreo: ChoreoData) =>
        canWrite(this.owners, this.me?.id ?? "", choreo.UserId ?? "");
    },
    canDeleteChoreo(): (choreo: ChoreoData) => boolean {
      return (choreo: ChoreoData) =>
        canDelete(this.owners, this.me?.id ?? "", choreo.UserId ?? "");
    },
    choreos(): ChoreoListItem[] {
      return this.teams
        .map((t: TeamData) =>
          t.SeasonTeams.map((st: SeasonTeamData) =>
            st.Choreos.map((c: ChoreoData) => ({
              ...c,
              teamId: t.id,
              teamName: t.name,
              seasonId: st.Season.id,
              seasonName: st.Season.name,
              seasonYear: st.Season.year,
            }))
          )
        )
        .flat(Infinity) as ChoreoListItem[];
    },
    sections(): SeasonSection<ChoreoListItem>[] {
      return groupChoreosBySeason(searchChoreos(this.choreos, this.searchTerm));
    },
  },
  watch: {
    "$store.state.clubId": {
      handler() {
        this.load();
      },
    },
  },
  mounted() {
    this.load();
    FeatureFlagService.isEnabled(FeatureFlagKeys.ACCESS_SHARING).then(
      (enabled) => {
        this.accessSharingEnabled = enabled;
      }
    );

    useHead({
      title: computed(() => this.t("nav.start")),
      meta: [
        {
          name: "description",
          content: computed(() => this.t("meta.defaults.description")),
        },
        {
          name: "twitter:description",
          content: computed(() => this.t("meta.defaults.description")),
        },
        {
          property: "og:description",
          content: computed(() => this.t("meta.defaults.description")),
        },
        {
          property: "og:title",
          content: computed(
            () =>
              `${this.t("general.ChoreoPlaner")} | ${this.t(
                "meta.defaults.title"
              )}`
          ),
        },
        {
          name: "twitter:title",
          content: computed(
            () =>
              `${this.t("general.ChoreoPlaner")} | ${this.t(
                "meta.defaults.title"
              )}`
          ),
        },
      ],
    });
  },
  methods: {
    /**
     * Deterministic badge color per team, so a team always shows the same color
     * @param {string} teamId - Team ID
     * @returns {string} Bootstrap badge classes
     */
    teamBadgeClass(teamId: string): string {
      const variants = [
        "bg-info-subtle text-info-emphasis",
        "bg-warning-subtle text-warning-emphasis",
        "bg-success-subtle text-success-emphasis",
        "bg-secondary-subtle text-secondary-emphasis",
        "bg-primary-subtle text-primary-emphasis",
        "bg-light-subtle text-light-emphasis",
      ];
      let hash = 0;
      for (const char of teamId) hash = (hash * 31 + char.charCodeAt(0)) | 0;
      return variants[Math.abs(hash) % variants.length] ?? "";
    },
    deleteChoreo(choreoId: string) {
      this.deleteChoreoId = choreoId;
      (
        this.$refs.deleteChoreoModal as InstanceType<typeof DeleteChoreoModal>
      ).open();
    },
    onChoreoDeleted(choreoId: string) {
      this.teams = this.teams.map((t: TeamData) => ({
        ...t,
        SeasonTeams: t.SeasonTeams.map((st: SeasonTeamData) => ({
          ...st,
          Choreos: st.Choreos.filter((c: ChoreoData) => c.id !== choreoId),
        })),
      }));
    },
    load() {
      let getClubPromise: Promise<ClubData | undefined | void> | null = null;

      if (this.$store.state.clubId) {
        getClubPromise = ClubService.getById(
          this.$store.state.clubId
        ) as Promise<ClubData>;
      } else {
        getClubPromise = (ClubService.getAll() as Promise<ClubData[]>).then(
          (clubList: ClubData[]) => {
            if (clubList.length == 0) {
              (
                this.$refs.createClubModal as InstanceType<
                  typeof CreateClubModal
                >
              ).open();
            } else {
              const club = clubList[0];
              if (club) this.$store.commit("setClubId", club.id);
              return club;
            }
          }
        );
      }

      getClubPromise.then((club: ClubData | undefined | void) => {
        if (!club) this.$store.commit("setClubId", null);
        else {
          this.club = club;
          this.teams =
            club?.Teams.map((t: TeamData) => ({
              ...t,
              SeasonTeams: t.SeasonTeams.sort(
                (a: SeasonTeamData, b: SeasonTeamData) =>
                  b.Season.year - a.Season.year
              ).map((st: SeasonTeamData) => ({
                ...st,
                Choreos: st.Choreos.sort(
                  (a: ChoreoData, b: ChoreoData) =>
                    new Date(b.createdAt ?? 0).getTime() -
                    new Date(a.createdAt ?? 0).getTime()
                ),
              })),
            })).sort((a: TeamData, b: TeamData) =>
              a.name.localeCompare(b.name)
            ) || [];
          this.loading = false;
        }
      });
    },
    onClubCreated() {
      (
        this.$refs.createClubModal as InstanceType<typeof CreateClubModal>
      ).close();
      this.load();
    },
    addChoreo() {
      this.load();
    },
    onTeamCreated(team: TeamData) {
      this.$router
        .push({
          name: "Team",
          params: { teamId: team.id, locale: this.$i18n.locale },
        })
        .catch(() => {
          error("Redundant navigation to team", ERROR_CODES.REDUNDANT_ROUTING);
        });
    },
    openCreateChoreoModal(teamId?: string, seasonId?: string) {
      (
        this.$refs.createChoreoModal as InstanceType<typeof CreateChoreoModal>
      ).open(teamId, seasonId);
    },
    openCreateSeasonModal(teamId?: string) {
      (
        this.$refs.createSeasonModal as InstanceType<typeof CreateSeasonModal>
      ).open(teamId);
    },
    openCreateTeamModal() {
      (
        this.$refs.createTeamModal as InstanceType<typeof CreateTeamModal>
      ).open();
    },
    onSeasonTeamCreation() {
      this.load();
    },
  },
});
</script>

<style lang="scss" scoped>
h3,
h4,
h5 {
  font-weight: bold;
}

.choreo-card {
  cursor: pointer;
  transition:
    box-shadow 150ms ease-out,
    transform 150ms ease-out;

  &:hover {
    box-shadow: var(--bs-box-shadow);
    transform: translateY(-2px);
  }
}

.counts {
  font-variant-numeric: tabular-nums;
}
</style>
