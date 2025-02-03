<script>
  let { data } = $props();
  const { title, datasets, Component } = data;
</script>

<h1>{title}</h1>
{#each datasets as dataset}
  <div>
    <Component {dataset}/>
  </div>
{/each}