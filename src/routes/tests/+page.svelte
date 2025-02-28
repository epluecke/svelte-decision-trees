<script>
  let key = 0; // Start with a unique key value

  // Function to reload the SVG by changing the key
  function reloadSVG() {
    key += 1; // Change the key value to trigger a re-render
  }
</script>

<!-- Button to reload SVG -->
<button on:click={reloadSVG}>Reload SVG</button>

<!-- SVG component that will reload when the key changes -->
<svg {key} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
  <circle cx=100 cy=50 r={1+key} fill="blue" />
</svg>
