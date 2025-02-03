<script>
  let { dataset } = $props();
  const { id, title, properties } = dataset;
  const { total_samples, train_samples, prune_samples, test_samples, features, class_names } = properties;
  const num_features = features.length;
  const num_classes = class_names.length;
</script>

<h2>{title}</h2>
<a href="/{id}/tree">show full tree (explore)</a> &nbsp;&nbsp;
<a href="/{id}/grow">grow tree</a> &nbsp;&nbsp;
<a href="/{id}/csv-raw">show raw data (csv)</a>
<p>
  Total no. of samples: {total_samples}
</p>
<ul>
  <li>Training: {train_samples}</li>
  <li>Pruning: {prune_samples}</li>
  <li>Testing: {test_samples}</li>
</ul>

No. of features: {num_features}
<ul>
  {#each features as feature}
    <li>{feature.name} &mdash; {feature.type}</li>
  {/each}
</ul>
<!-- <table>
	<thead>
		<tr>
      <th>Name</th>
      <th>Type</th>
		</tr>
	</thead>
	<tbody>
		{#each features as feature}
			<tr>
				<td>{feature.name}</td>
				<td>&mdash; {feature.type}</td>
			</tr>
		{/each}
	</tbody>
</table> -->

No. of classes: {num_classes}
<ul>
  {#each class_names as className}
    <li>{className}</li>
  {/each}
</ul>
<hr />