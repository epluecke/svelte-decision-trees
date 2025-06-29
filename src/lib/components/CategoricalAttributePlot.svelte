<script>
  import { onMount } from 'svelte';
  import * as d3 from 'd3';
  // import AxisLeft from './AxisLeftV5.svelte';
  // import XAxisLabel from './XAxisLabel.svelte';
  // import YAxisLabel from './YAxisLabel.svelte';

  // Props: input parameters for the component
  let {
    data, // probably: decisionTree.findNode(selectedSplitNode).trainSamples
    featureName, // selectedSplitFeatureName
    featureValues, // properties.catFeatureValues[selectedSplitFeatureName]
    targetName, // properties.target
    targetValues, // properties.targetValues
    color, // color scheme
    chartWidth,
    chartHeight // width resp. height of the chart, specified from inside +page.svelte
  } = $props();

  let chartSVG;
  
  // Specify the chart’s dimensions.
  const width = chartWidth; // 928
  const height = chartHeight; // 300
  const margin = { 
    top: 10, 
    right: 10, 
    bottom: 50, 
    left: 15 
  };

  // Group first by featureName, then by targetName, and count the number of samples in each group.
  const rollup = d3.rollup(data, d => d.length, d => d[featureName], d => d[targetName]);

  // Modify rollup by adding entries for missing keys:
  // Check for each Map M in rollup if it contains each of the keys tv of targetValues; 
  // if tv is not contained as a key in M, then add the pair (tv,0) to M.
  rollup.forEach( M =>
    targetValues.forEach( tv => {
      if(!M.has(tv)) { 
        // if this condition is true, then M does not contain the key tv 
        // => need to add the pair (tv,0) manually.
        M.set(tv, 0);
      }
    })          
  );

  // Build the series by stacking the rollup w/ targetValues as keys.
  const stackedData = d3.stack()
      .keys(targetValues)
      .value(([,D], key) => D.get(key))
    (rollup);

  // Prepare the scales for positional and color encodings.
  const xScale = d3.scaleBand()
      .domain(featureValues)
      .range([margin.left, width - margin.right])
      .padding(0.1);

  const yScale = d3.scaleLinear()
      .domain([0, d3.max(stackedData, d => d3.max(d, d => d[1]))])
      .rangeRound([height - margin.bottom, margin.top]);

  onMount(() => {
    
    const svg = d3.select(chartSVG)
        .attr("viewBox", [0, 0, width, height]);

    // Append the x-axis.
    svg.append("g")
        .attr("transform", `translate(0,${height - margin.bottom})`)
        .call(d3.axisBottom(xScale).tickSize(0))
        .selectAll('.tick > text')
					.attr('y', 0)
					.attr('dy', '1em')
					.attr('dx', '-0.25em')
					.attr('text-anchor', 'end')
					.attr('transform', 'rotate(-45)')
        .call(g => g.selectAll(".domain").remove());

  });



</script>


<svg bind:this={chartSVG} width="100%" style="max-width: 100%; height: auto;">

  <!-- 
  Append a group for each series (i.e. for each targetValue; the series are 
                    the 2 arrays contained in the outermost array called "stackedData").
  -->
  {#each stackedData as series}
    <g fill={color(series.key)}>

      <!-- Append a rect for each element in the series (element in the series = the inner arrays of length 2). -->                               
      {#each series as d}

        <rect
          x={xScale(d.data[0])}
          y={yScale(d[1])}
          width={xScale.bandwidth()}
          height={yScale(d[0]) - yScale(d[1])}
        />


      {/each}


    </g>
  <!-- Render all stacks (done in code above)-->
  
    
  {/each}

</svg>
