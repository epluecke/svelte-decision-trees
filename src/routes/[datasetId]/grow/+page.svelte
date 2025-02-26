<!--JavaScript-->
<script>
  import * as visTools from '$lib/visToolbox.svelte.js'; // zoom and tooltips
  // import { computeShiftedLinks } from '$lib/linkShifting.js';
  import { CART } from './CARTstep.js';
  import { d3TreeLayout } from './d3TreeLayout.js';
  import Papa from 'papaparse'; // library for parsing CSV data 
  import * as d3 from 'd3';

  
  let { data } = $props();
  const { title, properties, hierarchy, csv } = data;
  // parsedCSV.data: an array of objects, each of which corresponds to one row in the CSV file
  const parsedCSV = Papa.parse(csv, {
	    delimiter: ",",
      newline: "\n",
      header: true,
      dynamicTyping: true
    }
  );

  console.log(parsedCSV.data);
  // console.log(title);
  // console.log(properties);

  // Building the root node via CART call (and prep work):
  // Return value: [nodeId, root], where nodeId is the next free node id
  let [nodeId, rootC] = CART(parsedCSV.data, properties.features, properties.target, properties.targetValues, 0)

  console.log(nodeId);
  console.log(rootC);

  const [ nodeWidth, nodeHeight ] = [ 200, 100 ];
  // Then we draw the nodes that have been built via this initial call to CART:
  const {root, linksShifted, x0, dx, dy, width, height, linkWidthFactor} = d3TreeLayout(rootC, properties.trainSamples, properties.targetValues, nodeWidth, nodeHeight); 

  console.log(root);
  console.log(linksShifted);
  console.log(x0);
  console.log(dx);
  console.log(dy);
  console.log(width);
  console.log(height);
  console.log(linkWidthFactor);

  // number of classes in the data set
  const targetValues = properties.targetValues;
  // const nClasses = targetValues.length;

  // Color scheme for nodes/links (according to class/label)
  const color = d3.scaleOrdinal(d3.schemeObservable10);
  // Set the array of class names as the domain of the color scheme 
  const dom = targetValues;
  color.domain(dom);

  // Extract the node positions from the tree layout.
  let nodePositions = new Array(root.descendants().length);
  root.each(d => nodePositions[d.data.id] = { x: d.x, y: d.y } );

  /* TEMPLATE LITERALS USED IN HTML PART (VIS) */  
  // Build template literal for SVG viewBox dimensions
  const viewBoxDimensions = `${x0-(dx/2)} ${-dy/2} ${width} ${height}`;

  console.log(viewBoxDimensions);

  // Define transform template literal for nodes (g elements) (shifting)
  // const nodeTransform = (d) => 
        // `translate(${d.x-(nodeWidth/2)},${d.y})`;
        // `translate(${d.x-(nodeWidth/2)},${d.y-(nodeHeight/2)})`;


  // Function that determines the label text for nodes
  const labelText = (node) => (
    node.data.feature ? 
        // feature is defined => node is not a leaf
        // check featureType: 
        (node.data.featureType === "numerical" ?
        // if "numerical", write feature name and threshold, 
            `${node.data.feature} ≤ ${Math.round(node.data.threshold*1000)/1000}` :
        // if "categorical", write feature name and all feature values
            `${node.data.feature}?` //: [${node.data.threshold}]`
        ) : // not a leaf
        `class: ${node.data.classLabel}` // leaf
  )

  // Path string generator function for Bézier curves
  // C x1,y1  x2,y2  x,y -- x1,y1: control point 1; x2,y2: control point 2
  const pathString = (link) =>      // `M${link.x0},${link.y0} ` + ` L${link.x1},${link.y1}`;
    `M${link.x0},${link.y0} ` +
    `C${link.x0},${(link.y1+link.y0)/2}` +
    ` ${link.x1},${(link.y1+link.y0)/2}` +
    ` ${link.x1},${link.y1}`;

  // Template literal for the style of the path elements (i.e. links), colour according to class.
  const pathStyle = (link) => 
      `fill: none; stroke: ${color(link.classLabel)}; stroke-width: ${link.value * linkWidthFactor};`;

  // Template literal for the style (fill colour) of the class distribution visualisation inside the nodes.
  const classDistRectStyle = (targetValue) =>
      `stroke-width: 0px; fill: ${color(targetValue)};`;

  /* HELPER FUNCTIONS FOR SHIFTING INNER RECTS IN CLASS DISTRIBUTION VISUALISATION IN NODES */
  /* parameter: node (node Object)
   * returns: a dict Object with the targetValues as keys and the shift amount 
   * for the inner rect of the respective class.
   */
  const shiftClassDistributionRects = ( node, targetValues ) => { 

    let shifts = new Object();

    shifts[targetValues[0]] = 0;
    // first (leftmost) mini-rect is not shifted, all others are shifted to the right by the sum
    // of the widths of their left neighbours.
    for (let k = 1; k < targetValues.length; k++) {
      shifts[targetValues[k]] = shifts[targetValues[k-1]] 
                                + (node.data.classDistribution[targetValues[k-1]]/node.data.numSamples)
                                  * (nodeWidth/2);
    }
    return shifts;
  };

   


  /* JUST SOME INSPECTION STUFF */
  console.log(root);
  console.log(properties);
  console.log(color(true));
  console.log(color(false));

  // $inspect(linksShifted);
  // $inspect(shiftedLinks);

  


  
</script>


<!-- HTML -->
<div class="flex-column" style="width: 100%; height: 100%;">

  <!-- Title and Nav Bar -->
  <div class="flex-row">
    <h1 style="margin: 0;">{ title }</h1>
    <div class="flex-item">
      <p> next free node id: { nodeId } </p>
    </div>

    <nav>
      <a href="/">back</a>
    </nav>    
  </div>

  <!-- Tree Vis -->
  <div class="flex-row flex-item">
    
    <svg id="tree-svg" class="flex-item" viewBox="-500 -100 1000 1000">
      <g use:visTools.initPanzoom>

        <!--links/edges-->
        {#each linksShifted as link}
        <!--each entry of beziers is the path string for a specific link-->
          <path
            style={pathStyle(link,link.classLabel)}
            d={pathString(link)}
            use:visTools.tooltip={`${link.decisionInSource}<br>${link.value} ${link.value===1?"sample":"samples"}`}
          />
          {#if link.value > 0}
            <text text-anchor="middle" x={link.x1} y={link.y1} dy=-10 style="font: 14px sans-serif;">
              {link.classLabel.slice(0,3)}
            </text>
          {/if}
        {/each}

        <!--nodes-->
        {#each root.descendants() as node}
          <g transform={`translate(${node.x-(nodeWidth/2)},${node.y})`}
             use:visTools.tooltip={`this is a node`}
          >
            <!-- outer rect representing the node -->
            <rect class="node" width={nodeWidth} height={nodeHeight} />
            <g class="node-label" transform={`translate(${nodeWidth/2},${nodeHeight/2})`}>
              <text text-anchor="middle" dy=-15
                    style="font: 14px sans-serif; text-align: left; fill: red; ">
                    <!-- dx={nodeWidth/2} dy={nodeHeight/4}  -->
                {labelText(node)}
              </text>
              <g transform={`translate(${-nodeWidth/4},2)`} >
                <!-- Translate following rect to simulate padding in y-direction -->
                <rect width={nodeWidth/2} height={15} /> 
                <!-- x={nodeWidth/4} y={nodeHeight-20} -->

                <!-- ADD SMALLER RECTS, ONE FOR EACH ENTRY tv OF targetValues W/ WIDTH -->
                <!-- node.data.classDistribution[tv] / node.data.numSamples -->
                {#each targetValues as tv}
                  <rect x={shiftClassDistributionRects(node,targetValues)[tv]}
                        width={(node.data.classDistribution[tv]/node.data.numSamples)*(nodeWidth/2)} 
                        height=15 
                        style={classDistRectStyle(tv)}
                  />
                {/each}
                {#each targetValues as tv}
                  {#if node.data.classDistribution[tv] > 0}
                    <text text-anchor="middle" dominant-baseline="auto" dy=12 
                          dx={shiftClassDistributionRects(node,targetValues)[tv]+(node.data.classDistribution[tv]/node.data.numSamples)*(nodeWidth/4)} 
                          style="font: 10px sans-serif; text-align: left; fill: white; ">
                      {node.data.classDistribution[tv]}
                    </text>
                    <text text-anchor="middle" dominant-baseline="auto" dy=30
                          dx={shiftClassDistributionRects(node,targetValues)[tv]+(node.data.classDistribution[tv]/node.data.numSamples)*(nodeWidth/4)} 
                          style="font: 10px sans-serif; text-align: left; fill: black; ">
                      {tv.slice(0,3)}
                    </text>
                  {/if}
                {/each}
              </g>
            </g>
          </g>
        {/each}

      </g>  
    </svg>

  </div>  
</div>

<!--CSS-->
<style>

  .flex-column {
    display: flex;
    flex-direction: column;
    /*gap: 10px;*/
    box-sizing: border-box;

    & > .flex-item {
        overflow-y: auto;
        overflow-x: hidden;
    }
  }

  .flex-row {
    display: flex;
    flex-direction: row;
    /*gap: 10px;*/
    padding: 8px;
    box-sizing: border-box;
  }

  .flex-item {
    flex: 1;
    /* border: dotted 5px rgba(0, 131, 11, 0.692);
    padding: 2px;
    margin: 2px; */
    background-color: whitesmoke;
  }

  p {
    text-align: center;
    margin: 10px 0px;
  }

  nav {
    /* align-self: flex-end; */
    padding: 2px 0px;

    & > a {
      padding: 0px 8px 0px 2px;
    }
  }

  rect {
    stroke-linejoin: round;
    stroke-opacity: 0.9;
    stroke: black;
  }

  .node {
    stroke-width: 2; 
    fill: transparent;
  }

</style>