<script>
  import Papa from 'papaparse'; // library for parsing CSV data 
  import { computeValueCounts, roundToMax1DecimalPlace } from "$lib/CART/helpers";
  import { base } from '$app/paths';

  let { dataset } = $props();
  const { id, title, properties, trainingSet } = dataset;
  const { totalSamples, trainSamples, pruneSamples, testSamples, features, target, targetValues } = properties;
  const numFeatures = features.length;
  const numClasses = targetValues.length;

  // parsedCSVtrain.data: an array of objects, each of which corresponds to one row in the CSV file of training data
  const parsedCSVtrain = Papa.parse(trainingSet, {
	    delimiter: ",",
      newline: "\n",
      header: true,
      dynamicTyping: true
    }
  );

  const classDistrAbs = computeValueCounts(parsedCSVtrain.data,target,targetValues);
  const classDistrRel = {};
  for (const targetValue of targetValues) {
    classDistrRel[targetValue] = (classDistrAbs[targetValue] / trainSamples) * 100;    
  }
  
</script>

<!-- <div> -->
  <h2>{title}</h2>
  <a href="{base}/{id}/grow">grow tree</a> &nbsp;&nbsp;&nbsp;
  <a href="{base}/{id}/trainingSet">show training data</a>&nbsp;&nbsp;&nbsp;
  <a href="{base}/{id}/testSet">show test data</a>

  <div style="margin-top: 32px;">

    <div style="margin-top: 32px;">
      <p>
        No. of samples: {totalSamples}
      </p>
      <ul>
        <li>Training Set: {trainSamples}</li>
        <!-- <li>Pruning: {pruneSamples}</li> -->
        <li>Test Set: {testSamples}</li>
      </ul>
    </div>

    <div style="margin-top: 20px;">
      <p>
      No. of features: {numFeatures}
      </p>
      <ul>
        {#each features as feature}
          <li>{feature.name} &mdash; {feature.type}</li>
        {/each}
      </ul>
    </div>

    <div style="margin-top: 20px;">
      <p>
      No. of classes: {numClasses}
      </p>
      <ul>
        {#each targetValues as targetValue}
          <li>{targetValue} — {classDistrAbs[targetValue]} ({roundToMax1DecimalPlace(classDistrRel[targetValue])} %) </li>
        {/each}
      </ul>
    </div>

  </div>


<style>

  p {
    font-weight: 500;
  }

  li {
    font-weight: 300;
  }

  h2 {
    font-size: 24pt;
    font-weight: 600;
    margin: 0px 0px 23px 0px;
  }

</style>