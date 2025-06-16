



/* Draws a Stacked Histogram plot for the value distribution of a given *numerical* feature in the specified dataset.
 * Parameters: 
 * - 
 */
 export function visualizeDistributionForCategoricalFeature(data, featureName, targetName, chartWidth = 500, chartHeight = 280) {
  
  // Specify the chart’s dimensions.
  const width = chartWidth; // 928
  const height = chartHeight; // 300
  const margin = { top: 25, right: 25, bottom: 35, left: 35 };

  // Let targetValues be the list of all classes in the dataset.
  const targetValues = getAttributeValues(data, targetName); 
  // equivalent to: d3.union(data.map(d => d[targetName]))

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
  const series = d3.stack()
      .keys(targetValues)
      .value(([,D], key) => D.get(key))
    (rollup);

  // Prepare the scales for positional and color encodings.
  const xScale = d3.scaleBand()
      .domain(getAttributeValues(data, featureName))
      .range([margin.left, width - margin.right])
      .padding(0.1);

  const yScale = d3.scaleLinear()
      .domain([0, d3.max(series, d => d3.max(d, d => d[1]))])
      .rangeRound([height - margin.bottom, margin.top]);

  const color = d3.scaleOrdinal()
      .domain(series.map(d => d.key))
      .range(d3.schemeObservable10)
      .unknown("#ccc");

  // Create the SVG container.
  const svg = d3.create("svg")
      .attr("width", width)
      .attr("height", height)
      .attr("viewBox", [0, 0, width, height])
      .attr("style", "max-width: 100%; height: auto;");

  // Append a group for each series (i.e. for each targetValue; the series are the 2 arrays contained in the outermost array called "series"), and a rect for each element in the series (element in the series = the innermost arrays of length 2).
  svg.append("g")
    .selectAll()
    .data(series)
    // one group per targetValue (true/false)
    .join("g")
      // fill color according to target label/ color scale defined above
      .attr("fill", d => color(d.key))
    .selectAll("rect")
    // one rect per element in the series (key function needed here)
    .data(D => D.map(d => (d.key = D.key, d)))
    .join("rect")
      .attr("x", d => xScale(d.data[0])) 
      // in current example: d.data[0] is the value of the feature (e.g. "sunny" for feature "outlook" in 
      // Tennis dataset), xScale(d.data[0]) is thus the resulting coordinate value on the x-axis
      .attr("y", d => yScale(d[1])) 
      // in current example: d[1] is the population value, yScale(d[1]) is thus the resulting coordinate value on the y-axis (i.e. the top of the respective bar in the chart)
      .attr("height", d => yScale(d[0]) - yScale(d[1])) 
      // yScale(d[0]) is the lower end/bottom of the respective bar, so the difference yScale(d[0]) - yScale(d[1]) is a negative number (since y-coordinates have 0 at the top)
      .attr("width", xScale.bandwidth())
    // tooltips, probably
    .append("title")
      .text(d => `${featureName} = ${d.data[0]}\n${d.key}: ${d.data[1].get(d.key)}`
               + `\ntotal: ${d3.sum(d.data[1].values())}`);
      // e.g.: `outlook = sunny \n true: 2`

  // Append the horizontal axis.
  svg.append("g")
      .attr("transform", `translate(0,${height - margin.bottom})`)
      .call(d3.axisBottom(xScale).tickSizeOuter(0))
      .call(g => g.selectAll(".domain").remove())
      .call((g) => g.append("text")
          .attr("x", margin.left+(width-margin.left-margin.right)/2) // centers the x-axis label
          .attr("y", margin.bottom - 4)
          .attr("fill", "currentColor")
          .attr("text-anchor", "middle")
          .text(`${featureName}`));

  // Append the vertical axis.
  svg.append("g")
      .attr("transform", `translate(${margin.left},0)`)
      .call(d3.axisLeft(yScale)
              .ticks(null, "s")
              .tickFormat(d => Number.isInteger(d) ? d : '')
              //.tickValues(d3.range( Math.ceil(yScale.domain()[0]) , Math.floor(yScale.domain()[1]) + 1))
              //.tickFormat(d3.format("d")) // removes decimal places
      )
      .call(g => g.selectAll(".domain").remove())
      .call((g) => g.append("text")
          .attr("x", -margin.left)
          .attr("y", 10)
          .attr("fill", "currentColor")
          .attr("text-anchor", "start")
          .text("↑ No. of samples"));

  // Return the chart with the color scale as a property (for the legend).
  return Object.assign(svg.node(), {scales: {color}});
}

/* Draws a Stacked Histogram plot for the value distribution of a given *numerical* feature in the specified dataset.
 * Parameters: 
 * - 
 */
export function visualizeDistributionForNumericalFeature(data, featureName, targetName = "class", chartWidth = 500, chartHeight = 280) {
  
  // Specify the chart’s dimensions.
  const width = chartWidth; // 928
  const height = chartHeight; // 300
  const margin = { top: 25, right: 25, bottom: 35, left: 35 };

  // Let targetValues be the list of all classes in the Iris dataset.
  const targetValues = getAttributeValues(data, targetName); 
  // equivalent to: d3.union(irisData.map(d => d.class))

  // Determine the value range for the feature over all samples.
  const valueRange = d3.extent(data.map(d => d[featureName]));

  // Construct a linear scale from the valueRange to allow use of scale.ticks below (produces a nicer x-range).
  const scale = d3.scaleLinear()
      .domain(valueRange)
      .nice(); // 😃

  // Function that bins data using the valueRange/scale defined above.
  const binGen = d3.bin()
      .domain(scale.domain())
      .thresholds(scale.ticks((valueRange[1]-valueRange[0])/0.1))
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
      //.offset(d3.stackOffsetNone)
      //.order(d3.stackOrderNone)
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
  const color = d3.scaleOrdinal()
      .domain(series.map(d => d.key))
      .range(d3.schemeTableau10) // careful, this only has 10 colors!
      //.range(d3.schemeSpectral[series.length])
      .unknown("#ccc");

  // Create the SVG container.
  const svg = d3.create("svg")
      .attr("width", width)
      .attr("height", height)
      .attr("viewBox", [0, 0, width, height])
      .attr("style", "max-width: 100%; height: auto;");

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
      .attr("width", d => xScale(d.data.x1) - xScale(d.data.x0) - 1)
    // tooltips
    .append("title")
      .text(d => `${featureName} = ${d.data.x0}\n${d.key}: ${d.data[d.key]}`
               + `\ntotal: ${d3.sum(filterObjectByKeys(d.data, targetValues), e => e[1])}`);
  
  // Append the horizontal axis.
  svg.append("g")
      .attr("transform", `translate(0,${height - margin.bottom})`)
      .call(d3.axisBottom(xScale).ticks(width/50).tickSizeOuter(0))
      .call(g => g.selectAll(".domain").remove())
      .call((g) => g.append("text")
          .attr("x", width)
          .attr("y", margin.bottom - 4)
          .attr("fill", "currentColor")
          .attr("text-anchor", "end")
          .text(`value (${featureName}) →`));

  // Append the vertical axis.
  svg.append("g")
      .attr("transform", `translate(${margin.left},0)`)
      .call(d3.axisLeft(yScale)
              .ticks(null, "s")
              // since the y-axis only shows sample counts, we only need integer ticks
              .tickFormat(d => Number.isInteger(d) ? d : '')
      )
      .call(g => g.selectAll(".domain").remove())
      .call((g) => g.append("text")
          .attr("x", -margin.left)
          .attr("y", 10)
          .attr("fill", "currentColor")
          .attr("text-anchor", "start")
          .text("↑ No. of samples"));

  // Return the chart with the color scale as a property (for the legend).
  return Object.assign(svg.node(), {scales: {color, xScale}, bins});
}