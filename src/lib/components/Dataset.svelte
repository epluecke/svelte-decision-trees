<script>
  let { dataset } = $props();
  const { id, title, properties } = dataset;
  const { totalSamples, trainSamples, pruneSamples, testSamples, features, targetValues } = properties;
  const numFeatures = features.length;
  const numClasses = targetValues.length;
</script>

<h2>{title}</h2>
<a href="/{id}/tree">show full tree</a> &nbsp;&nbsp;
<a href="/{id}/grow">grow tree</a> &nbsp;&nbsp;
<a href="/{id}/trainingSet">show training data</a>&nbsp;&nbsp;
<a href="/{id}/testSet">show test data</a>
<p>
  Total no. of samples: {totalSamples}
</p>
<ul>
  <li>Training: {trainSamples}</li>
  <li>Pruning: {pruneSamples}</li>
  <li>Testing: {testSamples}</li>
</ul>

No. of features: {numFeatures}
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

No. of classes: {numClasses}
<ul>
  {#each targetValues as targetValue}
    <li>{targetValue}</li>
  {/each}
</ul>
<hr />