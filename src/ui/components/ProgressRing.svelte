<script lang="ts">
  /** `value` is 0..1; `null` shows an indeterminate spinner. */
  let { value = null, size = 24, label }: { value?: number | null; size?: number; label: string } =
    $props();

  const R = 9;
  const LENGTH = 2 * Math.PI * R;
  const shown = $derived(value == null ? 0.25 : Math.min(1, Math.max(0.04, value)));
</script>

<svg
  viewBox="0 0 24 24"
  width={size}
  height={size}
  class:spin={value == null}
  role="img"
  aria-label={label}
>
  <circle cx="12" cy="12" r={R} class="track" />
  <circle
    cx="12"
    cy="12"
    r={R}
    class="bar"
    stroke-dasharray={LENGTH}
    stroke-dashoffset={LENGTH * (1 - shown)}
  />
</svg>

<style>
  svg {
    display: block;
    transform: rotate(-90deg);
  }
  circle {
    fill: none;
    stroke-width: 2.5;
  }
  .track {
    stroke: rgba(255, 255, 255, 0.2);
  }
  .bar {
    stroke: #fff;
    stroke-linecap: round;
    transition: stroke-dashoffset 300ms;
  }
  .spin {
    animation: turn 1s linear infinite;
  }
  @keyframes turn {
    from {
      transform: rotate(-90deg);
    }
    to {
      transform: rotate(270deg);
    }
  }
</style>
