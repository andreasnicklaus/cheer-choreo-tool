<template>
  <BPlaceholderWrapper :loading="!currentPositions">
    <template #loading>
      <BPlaceholder
        :width="width + 'px'"
        :height="_height + 'px'"
        animation="wave"
      />
    </template>
    <svg
      ref="svgCanvas"
      :class="`svgCanvas ${matType} m-2`"
      :height="_height"
      :width="width"
      xmlns="http://www.w3.org/2000/svg"
      :style="{
        backgroundSize: width / 7 + 'px 100%',
      }"
      @mouseleave="mouseLeave"
    >
      <circle
        v-for="position in proposedPositions"
        :id="'c' + position.MemberId + '-proposed'"
        :key="'c' + position.MemberId + '-proposed'"
        :r="dotRadius"
        :stroke="
          teamMembers.find((tm) => tm.id == position.MemberId)
            ?.ChoreoParticipation.color
        "
        stroke-width="2"
        :fill="
          teamMembers.find((tm) => tm.id == position.MemberId)
            ?.ChoreoParticipation.color + '55'
        "
        :style="{
          opacity: 0.2,
          cx: (position.x * width) / 100 + 'px',
          cy: (position.y * _height) / 100 + 'px',
        }"
        @click="
          acceptProposedPosition(position.MemberId, position.x, position.y)
        "
      />
      <circle
        v-for="position in positions || currentPositions"
        :id="'c' + position.MemberId"
        :key="'c' + position.MemberId"
        :r="dotRadius"
        :stroke="
          teamMembers.find((tm) => tm.id == position.MemberId)
            ?.ChoreoParticipation.color
        "
        stroke-width="2"
        :fill="
          selectedMemberId && position.Member?.id == selectedMemberId
            ? teamMembers.find((tm) => tm.id == position.MemberId)
                ?.ChoreoParticipation.color + '22'
            : teamMembers.find((tm) => tm.id == position.MemberId)
                ?.ChoreoParticipation.color + '55'
        "
        :style="{
          opacity:
            selectedMemberId && position.Member?.id == selectedMemberId
              ? 0.7
              : 1,
          cx: (position.x * width) / 100 + 'px',
          cy: (position.y * _height) / 100 + 'px',
        }"
        @mousedown="() => mouseEnter(position.MemberId)"
        @mouseup="mouseLeave"
      />
      <text
        v-for="position in proposedPositions"
        :id="'t' + position.MemberId + '-proposed'"
        :key="'t' + position.MemberId + '-proposed'"
        text-anchor="middle"
        alignment-baseline="central"
        :font-size="dotRadius / 20 + 'em'"
        :transform="`matrix(1,0,0,1,${(position.x * width) / 100},${
          (position.y * _height) / 100
        })`"
        :style="{
          'pointer-events': 'none',
          opacity: 0.2,
        }"
      >
        {{
          position.Member?.abbreviation ||
          position.Member?.nickname ||
          position.Member?.name
        }}
      </text>
      <text
        v-for="position in positions || currentPositions"
        :id="'t' + position.MemberId"
        :key="'t' + position.MemberId"
        text-anchor="middle"
        alignment-baseline="central"
        :font-size="dotRadius / 20 + 'em'"
        :transform="`matrix(1,0,0,1,${(position.x * width) / 100},${
          (position.y * _height) / 100
        })`"
        :style="{
          'pointer-events': 'none',
        }"
      >
        {{
          position.Member?.abbreviation ||
          position.Member?.nickname ||
          position.Member?.name
        }}
      </text>
      <text
        v-for="(_, i) in Array(7)"
        :key="i"
        text-anchor="middle"
        alignment-baseline="central"
        :y="15"
        :x="(width / 7) * (i + 1) - width / 7 / 2"
        :style="{
          'pointer-events': 'none',
          fill: '#6c757d !important',
          display: matType == 'cheer' ? 'block' : 'none',
        }"
      >
        {{ i + 1 }}
      </text>
    </svg>
  </BPlaceholderWrapper>
</template>

<script lang="ts">
import { Member, Participant, Position } from "@/types";
import gsap from "gsap";
import { PropType } from "vue";
import { defineComponent } from "vue";
import { track } from "@/utils/matomoTracking";

/**
 * @module Component:MatComponent
 *
 * @vue-data {String} selectedMemberId=null - The currently selected member's ID for interaction.
 * @vue-data {Number} snappingDistance=2 - The distance threshold for snapping positions.
 * @vue-data {Array} positions=null - The array of member positions on the mat.
 *
 * @vue-prop {Array} [currentPositions] - The current positions of all members.
 * @vue-prop {Array} [teamMembers] - The list of team members displayed on the mat.
 * @vue-prop {Number} [width=500] - The width of the SVG mat in pixels.
 * @vue-prop {Number} [height] - The height of the SVG mat in pixels.
 * @vue-prop {Number} [dotRadius=20] - The radius of each member's dot on the mat.
 * @vue-prop {Boolean} [snapping=true] - Whether position snapping is enabled.
 * @vue-prop {Number} [transitionMs=1000] - The transition duration for movements in milliseconds.
 * @vue-prop {Boolean} [interactive=true] - Whether the mat is interactive (allows dragging).
 * @vue-prop {String} [matType="square"] - The type/layout of the mat (e.g., 'square', 'cheer').
 * @vue-prop {Array} [proposedPositions] - the proposed positions of unpositioned members.
 *
 * @vue-computed {Number} _height - The computed height of the mat based on type and width
 *
 * @vue-event {Array} positionChange - Emitted when a member's position is changed. [selectedMemberId, xNew, yNew]
 *
 * @example <Mat :currentPositions="positions" :teamMembers="members" @positionChange="handler" />
 * @example <Mat :currentPositions="positions" :teamMembers="members" :width="800" :height="400" :dotRadius="30" :snapping="false" :transitionMs="500" :interactive="false" matType="cheer" :proposedPositions="proposedPositions" @positionChange="handler" />
 */
export default defineComponent({
  name: "MatComponent",
  props: {
    currentPositions: {
      type: Array as PropType<Position[]>,
      default: () => [],
    },
    teamMembers: {
      type: Array as PropType<Participant[]>,
      default: () => [],
    },
    width: {
      type: Number,
      default: 500,
    },
    height: {
      type: Number,
      required: false,
      default: null,
    },
    dotRadius: {
      type: Number,
      default: 20,
    },
    snapping: {
      type: Boolean,
      default: true,
    },
    transitionMs: {
      type: Number,
      default: 1000,
    },
    interactive: {
      type: Boolean,
      default: true,
    },
    matType: {
      type: String,
      default: "square",
    },
    proposedPositions: {
      type: Array as PropType<Position[]>,
      default: () => [],
    },
  },
  emits: ["positionChange"],
  data() {
    return {
      selectedMemberId: null as string | null,
      snappingDistance: 2,
      positions: [...(this.currentPositions || [])] as Position[],
    };
  },
  computed: {
    _height(): number {
      switch (this.matType) {
        case "1:2":
          return this.width / 2;
        case "3:4":
          return (this.width / 4) * 3;
        default:
          return this.height || this.width;
      }
    },
  },
  watch: {
    currentPositions: {
      handler(value: any) {
        this.positions = value;
      },
    },
  },
  mounted() {
    this.positions = this.currentPositions;
  },
  methods: {
    mouseEnter(member: string) {
      if (!this.interactive) return;
      this.selectedMemberId = member;
      (this.$refs.svgCanvas as HTMLElement).addEventListener(
        "mousemove",
        this.mouseMove,
        false
      );
    },
    mouseLeave() {
      if (!this.interactive) return;
      if (!this.selectedMemberId) return;
      (this.$refs.svgCanvas as HTMLElement).removeEventListener(
        "mousemove",
        this.mouseMove
      );
      this.selectedMemberId = null;
    },
    mouseMove(event: MouseEvent) {
      if (!this.selectedMemberId) return;

      const { x: canvasX, y: canvasY } = (
        this.$refs.svgCanvas as HTMLElement
      ).getBoundingClientRect();

      const selectedPosition = this.currentPositions.find(
        (p) => p.MemberId == this.selectedMemberId
      );

      let xNew = ((event.clientX - canvasX) / this.width) * 100;
      let yNew = ((event.clientY - canvasY) / this._height) * 100;

      if (xNew == selectedPosition?.x && yNew == selectedPosition?.y) return;

      if (this.snapping) {
        const otherPositions = this.currentPositions.filter(
          (p) => p.MemberId != this.selectedMemberId
        );

        if (otherPositions.length > 0) {
          const closestX = otherPositions.sort(
            (a, b) => Math.abs(a.x - xNew) - Math.abs(b.x - xNew)
          )[0]?.x;
          if (closestX && Math.abs(closestX - xNew) < this.snappingDistance)
            xNew = closestX;

          const closestY = otherPositions.sort(
            (a, b) => Math.abs(a.y - yNew) - Math.abs(b.y - yNew)
          )[0]?.y;
          if (closestY && Math.abs(closestY - yNew) < this.snappingDistance)
            yNew = closestY;
        }
      }

      xNew = Math.round(xNew * 10) / 10;
      yNew = Math.round(yNew * 10) / 10;

      const pos = this.positions.find(
        (p) => p.MemberId == this.selectedMemberId
      );
      if (pos) {
        pos.x = xNew;
        pos.y = yNew;
      }

      this.$emit("positionChange", this.selectedMemberId, xNew, yNew);
    },
    animatePositions(oldPositions: Position[], newPositions: Position[]) {
      if (newPositions && oldPositions)
        newPositions.forEach((np) => {
          const op = oldPositions.find((p) => p.MemberId == np.MemberId);
          if (np && op) {
            gsap.fromTo(
              `#c${np.MemberId}`,
              {
                cx: (op.x * this.width) / 100,
                cy: (op.y * this._height) / 100,
              },
              {
                cx: (np.x * this.width) / 100,
                cy: (np.y * this._height) / 100,
                duration: this.transitionMs / 1000,
                ease: "none",
              }
            );
            gsap.fromTo(
              `#t${np.MemberId}`,
              { x: (op.x * this.width) / 100, y: (op.y * this._height) / 100 },
              {
                x: (np.x * this.width) / 100,
                y: (np.y * this._height) / 100,
                duration: this.transitionMs / 1000,
                ease: "none",
              }
            );
          }
        });
    },
    acceptProposedPosition(memberId: string, x: number, y: number) {
      if (this.interactive) {
        track("editor", "AiProposalAccepted");
        this.$emit("positionChange", memberId, x, y);
      }
    },
  },
});
</script>

<style lang="scss" scoped>
.svgCanvas {
  border: 1px solid var(--color-mat-border);
  border-radius: 4px;
  background-color: var(--color-mat-bg);
  -webkit-touch-callout: none;
  -webkit-user-select: none;
  -moz-user-select: none;
  -ms-user-select: none;
  user-select: none;
  background-repeat: repeat;

  &.cheer {
    --mat-line-width: 3.5px;
    background-image: linear-gradient(
      to right,
      var(--color-mat-grid) var(--mat-line-width),
      var(--color-mat-bg) var(--mat-line-width)
        calc(100% - var(--mat-line-width)),
      var(--color-mat-grid) calc(100% - var(--mat-line-width))
    );
  }
}
</style>
