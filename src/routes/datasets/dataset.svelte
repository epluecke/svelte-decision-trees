<script>
  let { dataset } = $props();
  const { id, title, properties } = dataset;
  const { num_samples, feature_names, class_names } = properties;
</script>

<h2>{title}</h2>
<a href="/datasets/{id}">see vis</a>
<p>Number of samples: {num_samples}</p>
Feature names:
<ul>
  {#each feature_names as featureName}
    <li>{featureName}</li>
  {/each}
</ul>
Class names:
<ul>
  {#each class_names as className}
    <li>{className}</li>
  {/each}
</ul>
<hr />