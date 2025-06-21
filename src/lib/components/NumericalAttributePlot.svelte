<script>
  import { onMount } from "svelte";
  import * as d3 from 'd3';
	import { getAttributeValues } from "$lib/CART/helpers";
  // import AxisLeft from './AxisLeftV5.svelte';
  // import XAxisLabel from './XAxisLabel.svelte';
  // import YAxisLabel from './YAxisLabel.svelte';

  // Props: input parameters for the component
  let {
    data, // probably: decisionTree.findNode(selectedSplitNode).trainSamples
    featureName, // selectedSplitFeatureName
    targetName, // properties.target
    targetValues, // properties.targetValues
    color, // color scheme
    chartWidth,
    chartHeight // width resp. height of the chart, specified from inside +page.svelte
  } = $props();

  let chartSVG;
  // let containerEl;

  // Helper function for tooltips
  function filterObjectByKeys(object, keysToKeep) {
    return Object.entries(object).filter(([key]) => keysToKeep.includes(key));
  }

  function renderChart() {

    // Specify the chart’s dimensions.
    const width = chartWidth; // 928
    const height = chartHeight; // 300

    // const { width, height } = containerEl.getBoundingClientRect();
    const margin = { 
      top: 10, 
      right: 10, // 25, 
      bottom: 15, 
      left: 10 // 35 
    };

    // Determine the value range for the feature over all samples.
    const valueRange = d3.extent(data.map(d => d[featureName]));

    // Construct a linear scale from the valueRange to allow use of scale.ticks below 
    // (produces a nicer x-range).
    const scale = d3.scaleLinear()
        .domain(valueRange)
        .nice(); // 😃

    
    const mappedData = data.map((d) => d[featureName]);
    // console.log("-------------DATA:");
    // console.log(mappedData);
    // console.log("-------------THRESHOLDS(Freedman-Diaconis):");
    // console.log(d3.thresholdFreedmanDiaconis(mappedData, d3.min(mappedData), d3.max(mappedData)));
    // console.log("-------------THRESHOLDS(Sturges):");
    // console.log(d3.thresholdSturges(mappedData, d3.min(mappedData), d3.max(mappedData)));
    // console.log("-------------THRESHOLDS(Scott):");
    // console.log(d3.thresholdScott(mappedData, d3.min(mappedData), d3.max(mappedData)));

    const numThresholds = Math.min(
      100,
      Math.max(
        d3.thresholdFreedmanDiaconis(mappedData, d3.min(mappedData), d3.max(mappedData)),
        d3.thresholdSturges(mappedData, d3.min(mappedData), d3.max(mappedData)),
        d3.thresholdScott(mappedData, d3.min(mappedData), d3.max(mappedData))
      )
    );

    const numValues = getAttributeValues(data, featureName).length;

    console.log(`numThresholds: ${numThresholds}`);
    console.log(`ǹumValues : ${numValues}`)

    // Function that bins data using the valueRange/scale defined above.
    const binGen = d3.bin()
        .domain(scale.domain())
        // .thresholds(numThresholds)
        // .thresholds(50)
        .thresholds(scale.ticks(40))
        .value(d => d[featureName]);
    
    // Create a map: class → binned data.
    const binnedByCategory = Object.fromEntries(
      targetValues.map(cat => [
        cat,
        binGen(data.filter(d => d[targetName] === cat))
      ])
    );

    // Bin all of the data, no separation by class.
    const bins = binGen(data); 
    
    // Determine the series that need to be stacked.
    const stackedData = bins.map((bin, i) => {
      const binObj = { x0: bin.x0, x1: bin.x1 };
      for (const cat of targetValues) {
        binObj[cat] = (binnedByCategory[cat][i] || []).length;
      }
      return binObj;
    });

    // Function that stacks data using the targetValues defined above.
    const stackGen = d3.stack()
        // .offset(d3.stackOffsetWiggle)
        // .order(d3.stackOrderAppearance)
        // .order(d3.stackOrderDescending)
        .order(d3.stackOrderAscending)
        // .order(d3.stackOrderInsideOut)
        // .order(d3.stackOrderNone)
        .keys(targetValues);

    // Construct the series from the stackedData.
    const series = stackGen(stackedData);
    
    // Declare the x (horizontal position) scale.
    const xScale = d3.scaleLinear()
        .domain([bins[0].x0, bins[bins.length - 1].x1])
        .range([margin.left, width - margin.right]);
    
    // Declare the y (vertical position) scale.
    const yScale = d3.scaleLinear()
        .domain([0, d3.max(series, d => d3.max(d, d => d[1]))])
                // d3.max(stackedData, d => d3.sum(targetValues, c => d[c]))])
        .range([height - margin.bottom, margin.top]);

    // Declare the color scale for the targetValues.
    // const color = d3.scaleOrdinal()
    //     .domain(targetValues)
    //     .range(d3.schemeObservable10) // careful, this only has 10 colours!
    //     //.range(d3.schemeSpectral[series.length])
    //     .unknown("#ccc");


    /********* Actual SVG incl. children starts here ************/

    // Create the SVG container.
    const svg = d3.select(chartSVG)
        // .attr("width", width)
        // .attr("height", height)
        .attr("viewBox", [0, 0, width, height]);
        // .attr("style", "max-width: 100%; height: auto;");

    console.log(svg);

    // Append a group for each series (i.e. for each class; the series are the 3 arrays contained in the outermost array called "series"), and a rect for each element in the series (element in the series = the innermost arrays of length 2).
    svg.append("g")
      .selectAll()
      .data(series)
      // one group per class (setosa/versicolor/virginica)
      .join("g")
        // fill color according to class label/ color scale defined above
        .attr("fill", d => color(d.key))
      .selectAll("rect")
      // one rect per element in the series (key function needed here)
      .data(D => D.map(d => (d.key = D.key, d)))
      .join("rect")
        .attr("x", d => xScale(d.data.x0) + 1)
        .attr("y", d => yScale(d[1]))
        .attr("height", d => yScale(d[0]) - yScale(d[1])) 
        .attr("width", d => xScale(d.data.x1) - xScale(d.data.x0) - 1) // originally: - 1
      .append("title")
        .text(d => `${featureName} = ${d.data.x0}\n${d.key}: ${d.data[d.key]}`
                 + `\ntotal: ${d3.sum(filterObjectByKeys(d.data, targetValues), e => e[1])}`);
    
    // Append the x-xis.
    svg.append("g")
        .attr("transform", `translate(0,${height - margin.bottom})`)
        .call(d3.axisBottom(xScale).ticks(6).tickSize(0))
        .call(g => g.selectAll(".domain").remove());
        // .call((g) => g.append("text")
        //     .attr("x", width/2)
        //     .attr("y", margin.bottom - 4)
        //     .attr("fill", "currentColor")
        //     .attr("text-anchor", "middle")
        //     .text(`value (${featureName}) →`));

    // Append the y-axis.
    // svg.append("g")
    //     .attr("transform", `translate(${margin.left},0)`)
    //     .call(d3.axisLeft(yScale)
    //             .ticks(null, "s")
    //             // since the y-axis only shows sample counts, we only need integer ticks
    //             .tickFormat(d => Number.isInteger(d) ? d : '')
    //     )
    //     .call(g => g.selectAll(".domain").remove())
    //     .call((g) => g.append("text")
    //         .attr("x", -margin.left)
    //         .attr("y", 10)
    //         .attr("fill", "currentColor")
    //         .attr("text-anchor", "start")
    //         .text("↑ No. of samples"));
  
  }

  // Initial render on mount
  onMount(() => {
    renderChart();
    console.log("rendered chart")
  });

  // Re-render when the prop changes
  // $effect(() => {
  //   if (featureName) {
  //     console.log("re-rendered chart!")
  //     renderChart();
  //   }
  // });



</script>

<!-- <div bind:this={containerEl}> -->
  <svg bind:this={chartSVG} width="100%" style="max-width: 100%; height: auto;"></svg>
  <!-- <svg bind:this={chartSVG} width="100%" height={chartHeight}></svg> -->
<!-- </div> -->