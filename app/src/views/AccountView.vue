<template>
  <BContainer id="AccountView" data-view>
    <BRow align-v="center" align-h="between" class="mb-4">
      <BCol cols="12" md="auto" class="text-center">
        <BPlaceholderWrapper :loading="loading">
          <template #loading>
            <BPlaceholder
              type="avatar"
              height="120px"
              width="120px"
              animation="wave"
            />
          </template>
          <BAvatar
            variant="primary"
            size="120px"
            :src="currentProfilePictureBlob"
          />
        </BPlaceholderWrapper>
      </BCol>
      <BCol class="text-md-left">
        <BPlaceholderWrapper :loading="loading">
          <template #loading>
            <BPlaceholder
              width="35%"
              height="40px"
              class="mb-2"
              animation="wave"
            ></BPlaceholder>
            <BPlaceholder
              width="85%"
              height="24px"
              class="mb-3"
              animation="wave"
            ></BPlaceholder>
            <BPlaceholder width="50%" height="24px" animation="wave" />
            <BPlaceholder width="50%" height="24px" animation="wave" />
          </template>
          <h1>{{ user?.username }}</h1>
          <!-- sloplint-disable-next-line UI-003 -- email and confirmation status provide account context that the username cannot -->
          <p class="text-muted">
            <span v-if="user?.email" class="d-block d-md-inline me-2">
              {{ user?.email }}
            </span>
            <BBadge v-if="!user?.email" variant="secondary">
              {{ $t("accountView.no-email") }}
            </BBadge>
            <BBadge
              v-else-if="!user?.emailConfirmed"
              v-b-tooltip.hover="$t('accountView.check-email')"
              variant="danger"
              class="d-inline-flex align-items-center px-2"
            >
              <IBiExclamationTriangle class="me-2" font-scale="1.2" />
              {{ $t("accountView.nicht-bestaetigt") }}</BBadge
            >
            <BBadge
              v-else
              v-b-tooltip.hover="$t('accountView.bereits-bestaetigt')"
              variant="success"
              class="d-inline-flex align-items-center px-2"
            >
              <IBiCheckCircle class="me-2" font-scale="1.2" />
              {{ $t("accountView.bestaetigt") }}
            </BBadge>
          </p>
          <BRow v-show="user" class="text-muted text-start">
            <BCol cols="6" md="4" lg="2">
              {{ $t("accountView.erstellt-am") }}:
            </BCol>
            <BCol v-if="user" cols="6" md="8" lg="10">
              {{ toTimeAgo(user?.createdAt ?? null) }}
            </BCol>
            <BCol cols="6" md="4" lg="2">
              {{ $t("accountView.zuletzt-geaendert-am") }}:
            </BCol>
            <BCol v-if="user" cols="6" md="8" lg="10">
              {{ toTimeAgo(user?.createdAt ?? null) }}
            </BCol>
          </BRow>
        </BPlaceholderWrapper>
      </BCol>
    </BRow>

    <BTabs
      content-class="my-3"
      class="my-3"
      lazy
      :small="$store.state.isMobile"
    >
      <BTab :title="$t('konto')">
        <BForm @submit.prevent="saveUserInfo" @reset.prevent="resetUserInfo">
          <BFormGroup
            label-cols="12"
            label-cols-md="4"
            label-cols-lg="2"
            :label="$t('accountView.profilbild')"
            label-class="label-with-colon"
            :description="
              $t('accountView.lade-ein-bild-hoch-max-mb', [MAX_IMAGE_MB])
            "
          >
            <BRow align-v="center" align-h="around">
              <BCol cols="auto" class="text-center mb-2 mb-md-0">
                <BPlaceholderWrapper :loading="loading">
                  <template #loading>
                    <BPlaceholder
                      type="avatar"
                      width="80px"
                      height="80px"
                      animation="wave"
                    />
                  </template>
                  <div
                    id="profilePictureUpload"
                    ref="profilePictureUploadRef"
                    @mouseenter="profilePictureIsHovered = true"
                    @mouseleave="profilePictureIsHovered = false"
                  >
                    <BOverlay
                      :show="profilePictureIsHovered"
                      rounded="circle"
                      variant="dark"
                    >
                      <BAvatar
                        variant="primary"
                        size="80px"
                        :src="
                          profilePictureDeletion
                            ? undefined
                            : newProfilePictureBlob || currentProfilePictureBlob
                        "
                      />
                      <template #overlay>
                        <input
                          ref="profilePictureFile"
                          :style="{ width: '80px', height: '80px' }"
                          type="file"
                          accept="image/*"
                          class="input-file"
                          @change="submitProfilePicture"
                        />
                        <IBiCloudUpload color="white" font-scale="2" />
                      </template>
                    </BOverlay>
                  </div>
                </BPlaceholderWrapper>
              </BCol>
              <BCol cols="12" md="9">
                <div class="d-grid">
                  <BButton
                    variant="outline-secondary"
                    :disabled="
                      profilePictureDeletion ||
                      (!newProfilePicture && !currentProfilePictureBlob)
                    "
                    @click="
                      newProfilePicture = null;
                      profilePictureDeletion = true;
                    "
                  >
                    <IBiX />
                    {{ $t("accountView.bild-entfernen") }}
                  </BButton>
                </div>
              </BCol>
            </BRow>
            <BAlert
              :show="!newProfilePictureIsValid"
              class="my-1"
              variant="danger"
            >
              {{ newProfilePictureError }}
            </BAlert>
          </BFormGroup>

          <BFormGroup
            label-cols="12"
            label-cols-md="4"
            label-cols-lg="2"
            :label="$t('username')"
            label-class="label-with-colon"
            :state="loading || usernameIsValid"
            :invalid-feedback="usernameError"
            class="mb-2"
          >
            <BPlaceholderWrapper :loading="loading">
              <template #loading>
                <BPlaceholder type="input" animation="wave" />
              </template>
              <BFormInput
                v-model="username"
                :placeholder="$t('username')"
                :state="usernameIsValid"
              />
            </BPlaceholderWrapper>
          </BFormGroup>
          <BFormGroup
            label-cols="12"
            label-cols-md="4"
            label-cols-lg="2"
            :label="$t('e-mail-adresse')"
            label-class="label-with-colon"
            :state="loading || emailIsValid"
            :invalid-feedback="emailError"
            class="mb-2"
          >
            <BPlaceholderWrapper :loading="loading">
              <template #loading>
                <BPlaceholder type="input" animation="wave" />
              </template>
              <BInputGroup>
                <BFormInput
                  v-model="email"
                  :placeholder="$t('e-mail-adresse')"
                  :state="emailIsValid"
                  :disabled="user?.provider !== 'local'"
                />
                <template #append>
                  <BInputGroupText
                    v-if="
                      user?.email &&
                      !user?.emailConfirmed &&
                      email == user?.email
                    "
                    v-b-tooltip.hover="$t('accountView.check-email')"
                  >
                    <IBiExclamationTriangleFill
                      variant="danger"
                      font-scale="1.2"
                    />
                  </BInputGroupText>
                  <BInputGroupText
                    v-else-if="
                      user?.email &&
                      user?.emailConfirmed &&
                      email == user?.email
                    "
                    v-b-tooltip.hover="$t('accountView.bereits-bestaetigt')"
                  >
                    <IBiCheckCircleFill variant="success" font-scale="1.2" />
                  </BInputGroupText>
                  <BInputGroupText
                    v-else-if="email && email != user?.email"
                    v-b-tooltip.hover="$t('accountView.save-new-email-info')"
                  >
                    <IBiExclamationTriangleFill
                      variant="warning"
                      font-scale="1.2"
                    />
                  </BInputGroupText>
                  <BInputGroupText
                    v-else-if="!user?.email"
                    v-b-tooltip.hover="$t('accountView.no-email-info')"
                  >
                    <IBiInfo font-scale="1.2" />
                  </BInputGroupText>
                </template>
              </BInputGroup>

              <BAlert
                v-if="
                  user?.email && !user?.emailConfirmed && email == user?.email
                "
                show
                variant="warning"
              >
                <p>
                  {{ $t("account.email-confirmation-warning") }}
                </p>
                <BButton variant="link" @click="resendEmailConfirmationLink">{{
                  $t("account.link-nochmal-senden")
                }}</BButton>
              </BAlert>
            </BPlaceholderWrapper>
          </BFormGroup>

          <BRow>
            <BCol class="mb-2 mb-md-0">
              <div class="d-grid">
                <BButton
                  type="submit"
                  variant="success"
                  :disabled="
                    !usernameIsValid ||
                    !emailIsValid ||
                    !newProfilePictureIsValid ||
                    (username == user?.username &&
                      email == user?.email &&
                      !profilePictureDeletion &&
                      newProfilePicture == null)
                  "
                  >{{ $t("speichern") }}</BButton
                >
              </div>
            </BCol>
            <BCol cols="12" md="auto">
              <div class="d-grid">
                <BButton
                  type="reset"
                  variant="outline-secondary"
                  :disabled="
                    username == user?.username &&
                    email == user?.email &&
                    !profilePictureDeletion &&
                    newProfilePicture == null
                  "
                  >{{ $t("zuruecksetzen") }}</BButton
                >
              </div>
            </BCol>
          </BRow>
        </BForm>
      </BTab>
      <BTab :title="$t('verein', 2)">
        <BContainer
          v-if="clubs.length == 0"
          class="d-grid gap-2 mt-2"
          :style="{ maxWidth: '700px' }"
        >
          <p class="text-muted text-center w-75 mx-auto">
            {{ $t("accountView.no-clubs-info") }}
          </p>
          <BButton variant="success" @click="openCreateClubModal">
            <IBiPlus /> {{ $t("modals.create-club.neuer-verein") }}
          </BButton>
        </BContainer>
        <BTabs
          v-else
          :index="clubTabIndex"
          content-class="mt-3 mt-md-0 flex-grow-1"
          :vertical="!$store.state.isMobile"
          :small="$store.state.isMobile"
          justified
          nav-item-class="text-start"
          pills
          @update:index="updateClubTabIndex"
        >
          <BTab v-for="club in clubs" :key="club.id" :title="club.name">
            <template #title>
              {{ club.name }}
              <IBiCheckCircleFill
                v-if="$store.state.clubId == club.id"
                v-b-tooltip.hover="$t('start.aktiver-verein')"
                :class="{
                  'text-success': club.id != currentClub?.id,
                  'ms-1': true,
                }"
              />
            </template>
            <BForm @submit.prevent="onClubSave" @reset.prevent="onClubReset">
              <BFormGroup
                label-cols="12"
                label-cols-md="4"
                label-cols-lg="2"
                :label="$t('accountView.vereinslogo')"
                label-class="label-with-colon"
                :description="
                  $t('accountView.lade-ein-bild-hoch-max-mb', [MAX_IMAGE_MB])
                "
                class="mb-2"
              >
                <BRow align-v="center" align-h="around">
                  <BCol cols="auto" class="text-center mb-2 mb-md-0">
                    <div
                      id="clubLogoUpload"
                      ref="clubLogoUploadRef"
                      @mouseenter="clubLogoIsHovered = true"
                      @mouseleave="clubLogoIsHovered = false"
                    >
                      <BOverlay
                        :show="clubLogoIsHovered"
                        rounded="circle"
                        variant="dark"
                      >
                        <BAvatar
                          variant="primary"
                          size="80px"
                          :src="
                            clubLogoDeletion
                              ? undefined
                              : newClubLogoBlob || currentClubLogoBlob
                          "
                        />
                        <template #overlay>
                          <input
                            :style="{ width: '80px', height: '80px' }"
                            type="file"
                            accept="image/*"
                            class="input-file"
                            :disabled="!canWriteCurrentClub"
                            @change="(e) => submitClubLogo(club.id, e)"
                          />
                          <IBiCloudUpload color="white" font-scale="2" />
                        </template>
                      </BOverlay>
                    </div>
                  </BCol>
                  <BCol cols="12" md="8">
                    <div class="d-grid">
                      <BButton
                        variant="outline-secondary"
                        :disabled="
                          !canWriteCurrentClub ||
                          clubLogoDeletion ||
                          (!newClubLogo && !currentClubLogoBlob)
                        "
                        @click="
                          newClubLogo = null;
                          clubLogoDeletion = true;
                        "
                      >
                        <IBiX />
                        {{ $t("accountView.bild-entfernen") }}
                      </BButton>
                    </div>
                  </BCol>
                </BRow>
                <BAlert
                  :show="!newClubLogoIsValid"
                  variant="danger"
                  class="my-1"
                >
                  {{ newClubLogoError }}
                </BAlert>
              </BFormGroup>
              <BFormGroup
                label-cols="12"
                label-cols-md="4"
                label-cols-lg="2"
                :label="$t('modals.create-club.vereinsname')"
                label-class="label-with-colon"
                :state="loading || clubNameIsValid"
                :invalid-feedback="clubNameError"
                class="mb-2"
              >
                <BFormInput
                  v-model="clubName"
                  :placeholder="$t('name')"
                  :state="clubNameIsValid"
                  :disabled="!canWriteCurrentClub"
                />
              </BFormGroup>

              <BPlaceholderWrapper :loading="loading">
                <template #loading>
                  <BPlaceholder animation="wave" />
                  <BPlaceholder animation="wave" />
                </template>
                <BRow class="text-muted mb-4">
                  <BCol cols="6" md="4">
                    {{ $t("accountView.erstellt-am") }}:
                  </BCol>
                  <BCol cols="6" md="8">
                    {{ toTimeAgo(club?.createdAt ?? null) }}
                  </BCol>
                  <BCol cols="6" md="4">
                    {{ $t("accountView.zuletzt-geaendert-am") }}:
                  </BCol>
                  <BCol cols="6" md="8">
                    {{ toTimeAgo(club?.updatedAt ?? null) }}
                  </BCol>
                </BRow>
              </BPlaceholderWrapper>

              <BRow>
                <BCol class="mb-2 mb-md-0">
                  <div class="d-grid">
                    <BButton
                      type="submit"
                      variant="success"
                      :disabled="
                        !canWriteCurrentClub ||
                        !clubNameIsValid ||
                        !newClubLogoIsValid ||
                        (clubName == club.name &&
                          !clubLogoDeletion &&
                          newClubLogo == null)
                      "
                      >{{ $t("speichern") }}</BButton
                    >
                  </div>
                </BCol>
                <BCol cols="12" md="auto">
                  <BButton
                    type="reset"
                    variant="outline-secondary"
                    :disabled="
                      !canWriteCurrentClub ||
                      (clubName == club.name &&
                        !clubLogoDeletion &&
                        newClubLogo == null)
                    "
                    >{{ $t("zuruecksetzen") }}</BButton
                  >
                </BCol>
              </BRow>

              <div class="d-grid">
                <BButton
                  variant="outline-primary"
                  class="mt-2"
                  :disabled="$store.state.clubId == club.id"
                  @click="selectCurrentClub(club.id)"
                >
                  <IBiCheck />
                  {{ $t("accountView.als-aktiven-verein-auswaehlen") }}
                </BButton>
              </div>
              <p
                v-show="$store.state.clubId == club.id"
                class="text-muted text-center"
              >
                <small>
                  {{
                    $t(
                      "accountView.du-hast-diesen-verein-als-aktiven-verein-ausgewaehlt"
                    )
                  }}
                </small>
              </p>
            </BForm>

            <span
              v-b-tooltip.hover="
                !canDeleteCurrentClub
                  ? $t('accountView.cant-delete-access')
                  : clubs.length <= 1
                    ? $t('accountView.cant-delete-only-club')
                    : $store.state.clubId == club.id
                      ? $t('accountView.cant-delete-active-club')
                      : false
              "
              class="d-grid"
            >
              <BButton
                variant="outline-danger"
                :disabled="
                  !canDeleteCurrentClub ||
                  clubs.length <= 1 ||
                  $store.state.clubId == club.id
                "
                class="mt-2"
                @click="openDeleteClubModal"
              >
                <IBiExclamationTriangleFill />
                {{ $t("accountView.verein-loeschen") }}
              </BButton>
            </span>
          </BTab>
          <template #tabs-end>
            <hr />
            <BPlaceholder v-if="loading" type="input" animation="wave" />

            <BButton
              variant="link"
              class="text-success text-start"
              @click="openCreateClubModal"
            >
              <IBiPlus /> {{ $t("modals.create-club.neuer-verein") }}
            </BButton>
          </template>
        </BTabs>
      </BTab>
      <BTab v-if="accessSharingEnabled">
        <template #title>
          {{ $t("accountView.zugriff") }}
          <NewVersionBadge :versions="['0.13', '1.0.0']" />
        </template>
        <BAlert variant="secondary" :model-value="true" class="my-3">
          {{ $t("accountView.access-tab-help") }}
        </BAlert>
        <BRow class="mb-3">
          <BCol>
            <BCard border-variant="light" header-bg-variant="light">
              <template #header>
                <h5 class="mb-0">{{ $t("accountView.mit-mir-geteilt") }}</h5>
                <small class="text-muted">
                  {{ $t("accountView.mit-mir-geteilt-info") }}
                </small>
              </template>
              <BRow v-if="sharedWithMe.length > 0" class="mb-0">
                <BCol>
                  <BTable
                    :items="sharedWithMe"
                    :fields="sharedWithMeFields"
                    responsive
                    striped
                    data-testid="sharedWithMeTable"
                  >
                    <template #cell(name)="row">
                      {{ row.item.owner?.username }}
                    </template>
                    <template #cell(role)="row">
                      {{ $t("accountView.role." + row.item.role) }}
                    </template>
                    <template #cell(accepted)="row">
                      <BBadge
                        :variant="row.item.accepted ? 'success' : 'warning'"
                      >
                        {{
                          row.item.accepted
                            ? $t("accountView.angenommen")
                            : $t("accountView.ausstehend")
                        }}
                      </BBadge>
                      <span v-if="!row.item.accepted" class="ms-2">
                        <BButton
                          variant="success"
                          size="sm"
                          @click="acceptAccess(row.item.id)"
                        >
                          <IBiCheck />
                          {{ $t("accountView.annehmen") }}
                        </BButton>
                        <BButton
                          variant="danger"
                          size="sm"
                          class="ms-1"
                          @click="declineAccess(row.item.id)"
                        >
                          <IBiX />
                        </BButton>
                      </span>
                    </template>
                  </BTable>
                </BCol>
              </BRow>
              <BRow v-else class="mb-0">
                <BCol class="text-center text-muted">
                  {{ $t("accountView.no-shared-with-me") }}
                </BCol>
              </BRow>
            </BCard>
          </BCol>
        </BRow>
        <BRow class="mb-5">
          <BCol>
            <BCard
              border-variant="light"
              header-bg-variant="light"
              footer-bg-variant="light"
              footer-border-variant="light"
            >
              <template #header>
                <h5 class="mb-0">{{ $t("accountView.von-mir-verwaltet") }}</h5>
                <small class="text-muted">
                  {{ $t("accountView.von-mir-verwaltet-info") }}
                </small>
              </template>
              <template #footer>
                <div class="d-grid">
                  <BButton
                    variant="outline-success"
                    @click="openInviteUserModal"
                  >
                    <IBiPlus /> {{ $t("accountView.benutzer-hinzufuegen") }}
                  </BButton>
                </div>
              </template>
              <BRow v-if="managedByMe.length > 0" class="mb-0">
                <BCol>
                  <BTable
                    :items="managedByMe"
                    :fields="managedByMeFields"
                    responsive
                    striped
                    data-testid="managedByMeTable"
                  >
                    <template #cell(name)="row">
                      {{ row.item.child?.username }}
                    </template>
                    <template #cell(role)="row">
                      <BFormSelect
                        v-model="row.item.role"
                        :options="roleOptions"
                        size="sm"
                        @change="
                          updateAccess(row.item.id, { role: row.item.role })
                        "
                      />
                    </template>
                    <template #cell(accepted)="row">
                      <BBadge
                        :variant="row.item.accepted ? 'success' : 'secondary'"
                      >
                        {{
                          row.item.accepted
                            ? $t("accountView.angenommen")
                            : $t("accountView.ausstehend")
                        }}
                      </BBadge>
                    </template>
                    <template #cell(enabled)="row">
                      <BFormCheckbox
                        v-model="row.item.enabled"
                        switch
                        @change="
                          updateAccess(row.item.id, {
                            enabled: row.item.enabled,
                          })
                        "
                      />
                    </template>
                    <template #cell(actions)="row">
                      <BButton
                        variant="danger"
                        size="sm"
                        @click="removeAccess(row.item.id)"
                      >
                        <IBiTrash />
                      </BButton>
                    </template>
                  </BTable>
                </BCol>
              </BRow>
              <BRow v-else class="mb-0">
                <BCol class="text-center text-muted">
                  {{ $t("accountView.no-managed-by-me") }}
                </BCol>
              </BRow>
            </BCard>
          </BCol>
        </BRow>

        <div :style="{ maxWidth: '700px' }" class="mx-auto mb-5">
          <p class="text-muted small mt-4 mb-0">
            {{ $t("modals.invite-user.what-each-role-can-do") }}
          </p>
          <AccessOverViewTable />
        </div>
      </BTab>
      <BTab>
        <template #title>
          {{ $t("account.settings") }}
          <NewVersionBadge :versions="['0.10.3', '0.11.0']" />
        </template>
        <BForm @submit.prevent="saveSettings" @reset.prevent="resetSettings">
          <BFormGroup
            label-cols="12"
            label-cols-md="4"
            label-cols-lg="2"
            :label="$t('account.tracking-opt-out')"
            label-class="label-with-colon"
            :description="$t('account.tracking-info')"
            class="mb-2"
          >
            <BFormCheckbox id="tracking" v-model="tracking" class="py-1" switch>
              {{ $t("account.tracking-description") }}
            </BFormCheckbox>
          </BFormGroup>

          <BAlert v-if="tracking" :show="tracking" variant="warning">
            <h4 class="alert-heading">{{ $t("account.achtung") }}</h4>
            <p>
              {{ $t("account.tracking-warning") }}
            </p>
            <BButton variant="success" @click="tracking = false">
              <IBiArrowCounterclockwise class="me-2" />
              {{ $t("account.rueckgaengig-machen") }}
            </BButton>
          </BAlert>

          <BRow>
            <BCol class="mb-2 mb-md-0">
              <div class="d-grid">
                <BButton
                  type="submit"
                  variant="success"
                  :disabled="tracking == trackingConsent"
                  >{{ $t("speichern") }}</BButton
                >
              </div>
            </BCol>
            <BCol cols="12" md="auto">
              <div class="d-grid">
                <BButton
                  type="reset"
                  variant="outline-secondary"
                  :disabled="tracking == trackingConsent"
                  >{{ $t("zuruecksetzen") }}</BButton
                >
              </div>
            </BCol>
          </BRow>
        </BForm>
      </BTab>
      <BTab>
        <template #title>
          <span class="text-danger me-1">{{
            $t("accountView.gefahrenbereich")
          }}</span>
          <NewVersionBadge :versions="['0.10.3', '0.11.0']" />
        </template>
        <BFormGroup
          v-if="
            user == null || user?.provider == null || user?.provider === 'local'
          "
          label-cols="12"
          label-cols-md="4"
          label-cols-lg="2"
          :label="$t('accountView.passwort-aendern')"
          label-class="label-with-colon"
          :description="$t('account.reset-password-description')"
          class="mb-2"
        >
          <BButton
            variant="warning"
            class="d-block"
            @click="openChangePasswordModal"
          >
            <IBiKey />
            {{ $t("accountView.passwort-aendern") }}
          </BButton>
        </BFormGroup>
        <BFormGroup
          v-if="user && user.provider && user.provider !== 'local'"
          label-cols="12"
          label-cols-md="4"
          label-cols-lg="2"
          :label="$t('accountView.passwort-aendern')"
          label-class="label-with-colon"
        >
          <BBadge variant="primary" class="mt-2">
            <IBiGoogle v-if="user.provider === 'google'" class="me-1" />
            <IBiGithub v-if="user.provider === 'github'" class="me-1" />
            <IBiFacebook v-if="user.provider === 'facebook'" class="me-1" />
            {{ $t("auth.connectedViaProvider", { provider: user.provider }) }}
          </BBadge>
        </BFormGroup>
        <hr />
        <BFormGroup
          label-cols="12"
          label-cols-md="4"
          label-cols-lg="2"
          :label="$t('accountView.ai-access')"
          label-class="label-with-colon"
        >
          <BButton variant="secondary" class="mb-2" @click="openMcpInfoModal">
            <IBiGear />
            {{ $t("accountView.ai-access-configure") }}
          </BButton>
          <div class="text-muted small">
            {{ $t("accountView.ai-access-description") }}
          </div>
        </BFormGroup>
        <hr />
        <BFormGroup
          label-cols="12"
          label-cols-md="4"
          label-cols-lg="2"
          :label="$t('accountView.konto-loeschen')"
          label-class="label-with-colon"
          :description="
            user?.provider === 'local'
              ? $t('accountView.konto-loeschen-descriptions')
              : $t('accountView.konto-loeschen-descriptions-social')
          "
        >
          <BButton
            variant="danger"
            class="d-block"
            :disabled="
              user != null &&
              user?.provider != null &&
              user?.provider !== 'local'
            "
            @click="openDeleteAccountModal"
          >
            <IBiTrash />
            {{ $t("accountView.konto-loeschen") }}
          </BButton>
        </BFormGroup>
      </BTab>
    </BTabs>

    <CreateClubModal ref="createClubModal" :me="user" @club-created="init" />
    <InviteUserModal ref="inviteUserModal" @invited="loadUserAccess" />
    <DeleteClubModal ref="deleteClubModal" @club-deleted="init" />

    <ChangePasswordModal ref="changePasswordModal" />

    <DeleteAccountModal ref="deleteAccountModal" />
    <McpInfoModal ref="mcpInfoModal" />
  </BContainer>
</template>

<script lang="ts">
import Cookies from "js-cookie";

import AuthService from "@/services/AuthService";
import ChangePasswordModal from "@/components/modals/ChangePasswordModal.vue";
import DeleteAccountModal from "@/components/modals/DeleteAccountModal.vue";
import DeleteClubModal from "@/components/modals/DeleteClubModal.vue";
import McpInfoModal from "@/components/modals/McpInfoModal.vue";
import toTimeAgo from "@/utils/time";
import ClubService from "@/services/ClubService";
import UserAccessService from "@/services/UserAccessService";
import CreateClubModal from "@/components/modals/CreateClubModal.vue";
import InviteUserModal from "@/components/modals/InviteUserModal.vue";
import MessagingService from "@/services/MessagingService";
import NewVersionBadge from "@/components/NewVersionBadge.vue";
import { error, log, logQueryFailure } from "@/utils/logging";
import ERROR_CODES from "@/utils/error_codes";
// mapState was imported previously but is not used in this component
import { useHead } from "@unhead/vue";
import { useI18n } from "vue-i18n";
import { emailRegex } from "@/utils/validation";
import { canWrite, canDelete } from "@/utils/permissions";
import { track } from "@/utils/matomoTracking";
import { defineComponent } from "vue";
import FeatureFlagService, {
  FeatureFlagKeys,
} from "@/services/FeatureFlagService";

const MB = 1_048_576;
const MAX_IMAGE_MB = 2;

interface AccountClub {
  id: string;
  name: string;
  UserId?: string;
  logoExtension?: string;
  createdAt?: string;
  updatedAt?: string;
}

interface ChildAccess {
  id: string;
  role: string;
  accepted?: boolean;
  enabled?: boolean;
  owner?: { username: string };
  child?: { username: string };
}

interface AccountUser {
  id: string;
  username?: string;
  email?: string;
  emailConfirmed?: boolean;
  profilePictureExtension?: string;
  provider?: string;
  createdAt?: string;
  Clubs: AccountClub[];
  childAccess?: ChildAccess[];
}

type OwnerAccessLike = { ownerUserId: string; role: string; enabled?: boolean };

/**
 * @vue-data {Number} MAX_IMAGE_MB=2 - Maximum size for profile and club images in MB.
 * @vue-data {Boolean} loading=true - Indicates if the view is loading.
 * @vue-data {Object} user=null - The user object containing user information.
 * @vue-data {string|null} newProfilePicture=null - The new profile picture file to be uploaded.
 * @vue-data {Blob|null} currentProfilePictureBlob=null - The current profile picture as a Blob.
 * @vue-data {string|null} username=null - The username of the user.
 * @vue-data {string|null} email=null - The email address of the user.
 * @vue-data {string|null} newClubLogo=null - The new club logo file to be uploaded.
 * @vue-data {Blob|null} currentClubLogoBlob=null - The current club logo as a Blob.
 * @vue-data {string|null} clubName=null - The name of the club.
 * @vue-data {Boolean} tracking=false - Indicates if tracking is enabled.
 * @vue-data {Boolean} profilePictureDeletion=false - Whether the profile picture is marked for deletion.
 * @vue-data {Boolean} clubLogoDeletion=false - Whether the club logo is marked for deletion.
 * @vue-data {Number} clubTabIndex=0 - The index of the currently selected club tab.
 * @vue-data {Ref|null} profilePictureElement=null - Template ref for profile picture upload.
 * @vue-data {Ref|null} clubLogoElement=null - Template ref for club logo upload.
 * @vue-data {Array} sharedWithMe=[] - Array of users who have shared access with the current user.
 * @vue-data {Array} managedByMe=[] - Array of users the current user has granted access to.
 * @vue-data {Array} clubs=[] - Array of clubs the user belongs to.
 *
 * @vue-computed {Blob|null} newProfilePictureBlob - The new profile picture as a Blob.
 * @vue-computed {Object} currentClub - The currently selected club object.
 * @vue-computed {Blob|null} newClubLogoBlob - The new club logo as a Blob.
 * @vue-computed {Boolean} usernameIsValid - Whether the username is valid.
 * @vue-computed {string|null} usernameError - Error message for username validation.
 * @vue-computed {Boolean} emailIsValid - Whether the email is valid.
 * @vue-computed {string|null} emailError - Error message for email validation.
 * @vue-computed {Boolean} clubNameIsValid - Whether the club name is valid.
 * @vue-computed {string|null} clubNameError - Error message for club name validation.
 * @vue-computed {Boolean} newProfilePictureIsValid - Whether the new profile picture is valid.
 * @vue-computed {string|null} newProfilePictureError - Error message for new profile picture validation.
 * @vue-computed {Boolean} newClubLogoIsValid - Whether the new club logo is valid.
 * @vue-computed {string|null} newClubLogoError - Error message for new club logo validation.
 *
 * @vue-computed {MetaInfo} metaInfo
 *
 * @vue-method loadUserAccess() Load user access data for sharedWithMe and managedByMe.
 * @vue-method updateAccess(id, data) Update access permissions for a user.
 * @vue-method removeAccess(id) Remove access for a user.
 * @vue-method acceptAccess(id) Accept an access invitation.
 * @vue-method declineAccess(id) Decline an access invitation.
 */

export default defineComponent({
  name: "AccountView",
  components: {
    ChangePasswordModal,
    DeleteAccountModal,
    CreateClubModal,
    DeleteClubModal,
    NewVersionBadge,
    McpInfoModal,
  },
  setup() {
    const { t } = useI18n();
    return { t };
  },
  data: function () {
    return {
      MAX_IMAGE_MB,
      loading: true,
      user: null as AccountUser | null,
      newProfilePicture: null as File | null,
      currentProfilePictureBlob: undefined as string | undefined,
      username: null as string | null,
      email: null as string | null,
      newClubLogo: null as File | null,
      currentClubLogoBlob: undefined as string | undefined,
      clubName: null as string | null,
      tracking: Boolean(Cookies.get("mtm_consent")),
      profilePictureIsHovered: false,
      profilePictureDeletion: false,
      clubLogoIsHovered: false,
      clubLogoDeletion: false,
      clubTabIndex: 0,
      accessSharingEnabled: true,
      sharedWithMe: [] as ChildAccess[],
      managedByMe: [] as ChildAccess[],
      clubs: [] as AccountClub[],
    };
  },
  computed: {
    trackingConsent() {
      return Boolean(Cookies.get("mtm_consent"));
    },
    newProfilePictureBlob() {
      if (this.profilePictureDeletion) return null;
      return this.newProfilePicture
        ? URL.createObjectURL(this.newProfilePicture)
        : this.currentProfilePictureBlob;
    },
    currentClub() {
      return this.clubs[this.clubTabIndex];
    },
    newClubLogoBlob() {
      if (this.clubLogoDeletion) return null;
      return this.newClubLogo
        ? URL.createObjectURL(this.newClubLogo)
        : this.currentClubLogoBlob;
    },
    owners(): OwnerAccessLike[] {
      return this.$store.state.owners as OwnerAccessLike[];
    },
    me(): AccountUser | null {
      return this.$store.state.me as AccountUser | null;
    },
    canWriteCurrentClub() {
      return canWrite(
        this.owners,
        this.me?.id ?? "",
        this.currentClub?.UserId ?? ""
      );
    },
    canDeleteCurrentClub() {
      return canDelete(
        this.owners,
        this.me?.id ?? "",
        this.currentClub?.UserId ?? ""
      );
    },
    sharedWithMeFields() {
      return [
        { key: "name", label: this.$t("name") },
        { key: "role", label: this.$t("accountView.rolle") },
        {
          key: "accepted",
          label: this.$t("accountView.status"),
          class: "text-end",
        },
        { key: "actions", label: "" },
      ];
    },
    managedByMeFields() {
      return [
        { key: "name", label: this.$t("name") },
        { key: "role", label: this.$t("accountView.rolle") },
        { key: "accepted", label: this.$t("accountView.status") },
        { key: "enabled", label: this.$t("accountView.aktiv") },
        { key: "actions", label: "" },
      ];
    },
    roleOptions() {
      return [
        { value: "coach", text: this.$t("accountView.role.coach") },
        { value: "assistant", text: this.$t("accountView.role.assistant") },
        { value: "athlete", text: this.$t("accountView.role.athlete") },
      ];
    },

    usernameIsValid() {
      return this.username != null && this.username.length >= 6;
    },
    usernameError() {
      if (this.username == null || this.username.length == 0)
        return this.$t("login.bitte-angeben");
      else if (this.username.length < 6)
        return this.$t("login.benutzername-mindestens-laenge");
      else return undefined;
    },

    emailIsValid() {
      if (this.email == null) return false;
      const m = this.email.match(emailRegex);
      return m != null && m.length > 0;
    },
    emailError() {
      if (this.email == null || this.email.length == 0)
        return this.$t("login.bitte-angeben");
      const emailRegexMatches = this.email.match(emailRegex);
      if (!emailRegexMatches || emailRegexMatches.length <= 0)
        return this.$t("login.echte-email");
      else return undefined;
    },

    clubNameIsValid() {
      return this.clubName != null && this.clubName.length >= 3;
    },
    clubNameError() {
      if (this.clubName == null || this.clubName.length == 0)
        return this.$t("login.bitte-angeben");
      else if (this.clubName.length < 3)
        return this.$t("modals.create-club.min-vereinsname-length");
      else return undefined;
    },
    newProfilePictureIsValid() {
      const pic = this.newProfilePicture;
      if (!pic) return true;
      if (pic.size > MAX_IMAGE_MB * MB) return false;
      return true;
    },
    newProfilePictureError() {
      if (!this.newProfilePicture) return undefined;
      else {
        if (this.newProfilePicture.size > MAX_IMAGE_MB * MB)
          return this.$t(
            "accountView.es-ist-nicht-moeglich-bilder-hochzuladen-die-groesser-al-mb-gross-sind",
            [MAX_IMAGE_MB]
          );
      }
      return undefined;
    },
    newClubLogoIsValid() {
      const logo = this.newClubLogo;
      if (!logo) return true;
      if (logo.size > MAX_IMAGE_MB * MB) return false;
      return true;
    },
    newClubLogoError() {
      if (!this.newClubLogo) return undefined;
      else {
        if (this.newClubLogo.size > MAX_IMAGE_MB * MB)
          return this.$t(
            "accountView.es-ist-nicht-moeglich-bilder-hochzuladen-die-groesser-al-mb-gross-sind",
            [MAX_IMAGE_MB]
          );
      }
      return undefined;
    },
  },
  watch: {
    clubTabIndex() {
      this.resetClubInfo();
    },
  },
  mounted() {
    useHead({
      title: `${this.t("konto")} - ${this.t("general.ChoreoPlaner")} | ${this.t("meta.defaults.title")}`,
      titleTemplate: null,
      meta: [
        {
          vmid: "description",
          name: "description",
          content: this.t("meta.account.description"),
        },
        {
          vmid: "twitter:description",
          name: "twitter:description",
          content: this.t("meta.account.description"),
        },
        {
          vmid: "og:description",
          property: "og:description",
          content: this.t("meta.account.description"),
        },
        {
          vmid: "og:title",
          property: "og:title",
          content: `${this.t("konto")} - ${this.t("general.ChoreoPlaner")} | ${this.t("meta.defaults.title")}`,
        },
        {
          vmid: "twitter:title",
          name: "twitter:title",
          content: `${this.t("konto")} - ${this.t("general.ChoreoPlaner")} | ${this.t("meta.defaults.title")}`,
        },
      ] as any,
    });

    this.loading = true;
    this.init().then(async () => {
      this.loading = false;
      this.accessSharingEnabled = await FeatureFlagService.isEnabled(
        FeatureFlagKeys.ACCESS_SHARING
      );
      if (this.$store.state.clubId && this.user) {
        this.clubTabIndex = this.user.Clubs.indexOf(
          this.user.Clubs.find(
            (club: AccountClub) => club.id == this.$store.state.clubId
          )!
        );
      }
    });
  },
  methods: {
    toTimeAgo,
    init() {
      return AuthService.getUserInfo()
        .then((user) => {
          this.user = user as AccountUser;
          return Promise.all([
            this.loadProfileImage(),
            this.loadUserAccess(),
            this.loadClubs(),
          ]);
        })
        .then(() => {
          this.loadUserSettings();
        })
        .catch((e) => {
          logQueryFailure(
            e,
            "Cannot get user info",
            ERROR_CODES.USER_INFO_QUERY_FAILED
          );
          MessagingService.showError(
            this.$t("accountView.unbekannter-fehler"),
            this.$t("accountView.das-hat-nicht-funktioniert")
          );
        });
    },
    loadClubs() {
      return ClubService.getAll().then((clubs) => {
        this.clubs = clubs as AccountClub[];
      });
    },
    loadUserAccess() {
      UserAccessService.getOwners().then((access) => {
        this.sharedWithMe = (access as ChildAccess[]).filter((a) => a.enabled);
      });
      UserAccessService.getChildren().then((access) => {
        this.managedByMe = access as ChildAccess[];
      });
    },
    updateAccess(id: string, data: Partial<ChildAccess>) {
      UserAccessService.update(id, data).then(() => {
        track("account", "AccessUpdated");
        this.loadUserAccess();
      });
    },
    removeAccess(id: string) {
      UserAccessService.remove(id).then(() => {
        track("account", "AccessRemoved");
        this.loadUserAccess();
      });
    },
    acceptAccess(id: string) {
      UserAccessService.accept(id).then(() => {
        track("account", "AccessAccepted");
        this.loadUserAccess();
        this.$store.dispatch("loadUserInfo");
        this.loadClubs();
      });
    },
    declineAccess(id: string) {
      UserAccessService.decline(id).then(() => {
        track("account", "AccessDeclined");
        this.loadUserAccess();
      });
    },
    loadProfileImage() {
      if (this.user?.profilePictureExtension == null)
        this.currentProfilePictureBlob = undefined;
      else
        AuthService.getProfileImage(
          this.user.id,
          this.user.profilePictureExtension
        ).then((response) => {
          this.currentProfilePictureBlob = URL.createObjectURL(
            (response as { data: Blob }).data
          );
        });
    },
    loadClubLogo() {
      if (this.currentClub?.logoExtension == null)
        this.currentClubLogoBlob = undefined;
      else
        ClubService.getClubLogo(this.currentClub.id).then((response) => {
          this.currentClubLogoBlob = URL.createObjectURL(response);
        });
    },
    loadUserSettings() {
      this.resetUserInfo();
      this.resetClubInfo();
      this.resetSettings();
    },
    selectCurrentClub(id: string) {
      this.$store.commit("setClubId", id);
      track("account", "ClubSwitched");
    },
    saveSettings() {
      if (!this.tracking) {
        (window as unknown as { _paq: unknown[] })._paq.push([
          "forgetConsentGiven",
        ]);
        Cookies.remove("mtm_consent");
      } else {
        (window as unknown as { _paq: unknown[] })._paq.push([
          "rememberConsentGiven",
        ]);
      }
      MessagingService.showSuccess(
        this.$t("accountView.settings-saved"),
        this.$t("editView.gespeichert")
      );
    },
    resetSettings() {
      this.tracking = Boolean(Cookies.get("mtm_consent"));
    },
    submitProfilePicture() {
      this.newProfilePicture =
        (this.$refs.profilePictureFile as HTMLInputElement).files?.[0] ?? null;
      this.profilePictureDeletion = false;
    },
    submitClubLogo(clubId: string, event: Event) {
      this.newClubLogo = (event.target as HTMLInputElement).files?.[0] ?? null;
      this.clubLogoDeletion = false;
    },
    saveUserInfo() {
      const profilePictureUploaded = Boolean(this.newProfilePicture);
      const queries = [];
      if (this.profilePictureDeletion) {
        queries.push(AuthService.deleteProfilePicture());
      } else if (this.newProfilePicture)
        queries.push(AuthService.updateProfilePicture(this.newProfilePicture));

      queries.push(
        AuthService.updateUserInfo(this.username ?? "", this.email ?? "")
      );

      Promise.all(queries)
        .then(() => {
          track("account", "UserInfoSaved");
          if (profilePictureUploaded)
            track("account", "ProfilePictureUploaded");
          this.init();

          log("Your user information was saved!");
          MessagingService.showSuccess(
            this.$t("accountView.deine-nutzerinformationen-wurden-gespeichert"),
            this.$t("editView.gespeichert")
          );
        })
        .catch((e) => {
          error(e, ERROR_CODES.USER_UPDATE_FAILED);
          MessagingService.showError(
            this.$t("accountView.unbekannter-fehler"),
            this.$t("accountView.das-hat-nicht-funktioniert")
          );
        });
    },
    resetUserInfo() {
      this.newProfilePicture = null;
      this.profilePictureDeletion = false;
      this.username = this.user?.username ?? null;
      this.email = this.user?.email ?? null;
    },
    saveClubInfo() {
      if (!this.currentClub) return;
      const clubLogoUploaded = Boolean(this.newClubLogo);
      const queries = [];
      if (this.clubLogoDeletion) {
        queries.push(ClubService.deleteClubLogo(this.currentClub.id));
      } else if (this.newClubLogo) {
        queries.push(
          ClubService.updateClubLogo(this.currentClub.id, this.newClubLogo)
        );
      }
      queries.push(
        ClubService.update(this.currentClub.id, {
          name: this.clubName ?? undefined,
        })
      );

      Promise.all(queries)
        .then(() => {
          track("account", "ClubInfoSaved");
          if (clubLogoUploaded) track("account", "ClubLogoUploaded");
          this.init();

          log("Your club information was saved!");
          MessagingService.showSuccess(
            this.$t(
              "accountView.deine-vereinsinformationen-wurden-gespeichert"
            ),
            this.$t("editView.gespeichert")
          );
        })
        .catch((e) => {
          error(e, ERROR_CODES.CLUB_UPDATE_FAILED);
          MessagingService.showError(
            this.$t("accountView.unbekannter-fehler"),
            this.$t("accountView.das-hat-nicht-funktioniert")
          );
        });
    },
    resetClubInfo() {
      this.clubName = this.clubs[this.clubTabIndex]?.name ?? null;
      this.clubLogoDeletion = false;
      this.newClubLogo = null;
      this.loadClubLogo();
    },
    onClubReset() {
      this.resetClubInfo();
    },
    onClubSave() {
      this.saveClubInfo();
    },
    resendEmailConfirmationLink() {
      return AuthService.resendEmailConfirmationLink().then(() => {
        log("An email was sent with a link to confirm your email address.");
        MessagingService.showSuccess(
          this.$t(
            "accountView.die-e-mail-zur-bestaetigung-deiner-e-mail-adresse-wurde-erneut-verschickt-check-dein-postfach"
          ),
          this.$t("accountView.e-mail-versandt")
        );
      });
    },
    updateClubTabIndex(index: number) {
      this.clubTabIndex = index;
    },
    openCreateClubModal() {
      (
        this.$refs.createClubModal as InstanceType<typeof CreateClubModal>
      ).open();
    },
    openDeleteClubModal() {
      if (this.currentClub) {
        (
          this.$refs.deleteClubModal as InstanceType<typeof DeleteClubModal>
        ).open(this.currentClub.id);
      }
    },
    openInviteUserModal() {
      (
        this.$refs.inviteUserModal as InstanceType<typeof InviteUserModal>
      ).open();
    },
    openChangePasswordModal() {
      (
        this.$refs.changePasswordModal as InstanceType<
          typeof ChangePasswordModal
        >
      ).open();
    },
    openDeleteAccountModal() {
      (
        this.$refs.deleteAccountModal as InstanceType<typeof DeleteAccountModal>
      ).open();
    },
    openMcpInfoModal() {
      (this.$refs.mcpInfoModal as InstanceType<typeof McpInfoModal>).open();
    },
  },
});
</script>

<style lang="scss" scoped>
.input-file {
  opacity: 0;
  cursor: pointer;
  border-radius: 999px;
  position: absolute;

  transform: translateX(-30%) translateY(-30%);
}

#profilePictureUpload:hover {
  cursor: pointer;
}
</style>
