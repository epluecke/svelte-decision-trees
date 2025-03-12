<!-- svelte-ignore state_referenced_locally -->
<!--JavaScript-->
<script>

  import * as visTools from '$lib/vis/visToolbox.svelte.js'; // zoom and tooltips
  // import { computeShiftedLinks } from '$lib/linkShifting.js';
  import { CART, createHierarchy } from './CARTstepOLD.js';
  import { d3TreeLayout } from './d3TreeLayout.js';
  import { createDecisionTree } from './CARTstep.js';
  import Papa from 'papaparse'; // library for parsing CSV data 
  import * as d3 from 'd3';

  
  let { data } = $props();
  const { title, properties, csv } = data;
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

  const [ nodeWidth, nodeHeight ] = [ 200, 150 ];

  // number of classes in the data set
  const targetValues = properties.targetValues;
  // const nClasses = targetValues.length;

  // Color scheme for nodes/links (according to class/label)
  const color = d3.scaleOrdinal(d3.schemeObservable10);
  // Set the array of class names as the domain of the color scheme 
  const dom = targetValues;
  color.domain(dom);

  // Extract the node positions from the tree layout.
  // let nodePositions = new Array(root.descendants().length);
  // root.each(d => nodePositions[d.data.id] = { x: d.x, y: d.y } );

  /* TEMPLATE LITERALS USED IN HTML PART (VIS) */  
  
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
  console.log(parsedCSV.data);
  console.log(properties);
  // console.log(color(true));
  // console.log(color(false));

  // $inspect(linksShifted);
  // $inspect(shiftedLinks);


  // try some stuff: click on node -> some action happens
  //variable Init
	let count = $state(0);
	//function to be called on click
	function incrementCount() {
		//incremtent
		count++
	}


  // SVG Update Function: triggered when the user clicks the button to split a node.
  //  - Calls CART to update the tree hierarchy (adding new children to the split node and setting/updating 
  //    fields such as feature, threshold and impurity).
  //  - Calls d3treeLayout to update the tree layout. ??? or did we define this with $derived...
  // SVG is reloaded automatically since the underlying data has changed (reactivity due to $state & $derived).
  function updateSVG(splitNodeId) {

    // console.log("HELLO FROM updateSVG!");
    key++;

    // Do a CART splitting step: new nodes are added to the decision tree.
    decisionTree.CART(splitNodeId);

    console.log("Updated decision tree -- result of CART step:");
    console.log("nextFreeId = " + decisionTree.nextFreeId);
    console.log("root = ");
    console.log(decisionTree.root);

    // Recompute the layout of the tree, with the updated hierarchy 
    treeLayout = d3TreeLayout( 
                   decisionTree.root, // only contains the initialised root node at this moment
                   properties.trainSamples, 
                   properties.targetValues, 
                   nodeWidth,
                   nodeHeight
                 ); 


    console.log("root.descendants() = ");
    console.log(treeLayout.root.descendants());
    /* 
    console.log("root (after layouting):");
    console.log(treeLayout.root);
    console.log("linksShifted:");
    console.log(treeLayout.linksShifted);
    console.log("x0: " + treeLayout.x0);
    console.log("dx: " + treeLayout.dx);
    console.log("dy: " + treeLayout.dy);
    console.log("width (of drawing): " + treeLayout.width);
    console.log("height (of drawing): " + treeLayout.height);
    console.log("linkWidthFactor: " + treeLayout.linkWidthFactor); 
    */

    viewBoxDimensions = `${treeLayout.x0-(treeLayout.dx/2)} ${-treeLayout.dy/5} ${treeLayout.width} ${treeLayout.height}`;
    console.log("viewBoxDimensions: " + viewBoxDimensions);
  
    let splitNodeOptions =
      treeLayout.root.descendants()
        .filter(node => node.data.impurity > 0)
        .map(node => node.data.id);
  
  }

  /* Decision Tree + Layout Initialisation */
  // - Creates the decision tree for the first time (i.e. the DecisionTree object that is visualised 
  //   w/ d3TreeLayout -- after initialisation, it consists of only the root node).
  // - Computes the layout of the initial tree using the d3TreeLayout algorithm.

  // Unique key value (used to trigger SVG updates)
  let key = $state(0);

  let decisionTree = 
    createDecisionTree(
      parsedCSV.data,           // param: samples - data associated w/ the node, here: all data
      properties.features,      // param: features - list of features (each w/ type) of the classification problem
      properties.target,        // param: target; name of the target variable 
      properties.targetValues,  // param: targetValues; list of possible values of the target variable (= classes)
    );

  console.log("decisionTree (before layouting):");
  console.log(decisionTree);
  /* console.log(decisionTree.root);
  console.log(decisionTree.nextFreeId);
  console.log(decisionTree.getNode(0)); // should return the root
  console.log(decisionTree.getNode(3)); // should return null */


  // Compute initial tree layout.
  let treeLayout =
    d3TreeLayout( 
      decisionTree.root, // only contains the initialised root node at this moment
      properties.trainSamples, 
      properties.targetValues, 
      nodeWidth,
      nodeHeight
    ); 

  console.log("Initialised treeLayout:");
  console.log(treeLayout);

  // console.log(treeLayout.root.descendants().map(node => node.data.id));

  // Build template literal for SVG viewBox dimensions
  let viewBoxDimensions = (`${treeLayout.x0-(treeLayout.dx/2)} ${-treeLayout.dy/5} ${treeLayout.width} ${treeLayout.height}`);

  console.log("viewBoxDimensions: " + viewBoxDimensions);

  /* Declarations for dropdown menu (split node selection): */
  let splitNodeOptions =
    treeLayout.root.descendants()
      .filter(node => node.data.impurity > 0)
      .map(node => node.data.id);

	let selectedSplitNode = $state();
  /* End of declarations for dropdown menu. */

</script>


<!-- HTML -->
<div class="flex-column" style="width: 100%; height: 100%;">

  <!-- Title, Dropdown and Nav Bar -->
  <div class="flex-row">
    <h1 style="margin: 0;">{ title }</h1>
    <div class="flex-item">
      <!-- Dropdown menu of splittable nodes -->
      Select a node to split: 
      <!-- {#key key} -->
      <select bind:value={selectedSplitNode}>
        <option value={null}>Select...</option>
        {#each splitNodeOptions as splitNodeId}
          <option value={splitNodeId}>
            node {splitNodeId}
          </option>
        {/each}
      </select>
      <!-- {/key} -->
        

      <button type="button" disabled={selectedSplitNode === null} 
              onclick={() => updateSVG(selectedSplitNode)
              //console.log("Node " + selectedSplitNode + " will be split.")
              }>
        Split
      </button>

    </div>

    <nav>
      <a href="/">back</a>
    </nav>    
  </div>

  <!-- Tree Vis -->
  <div class="flex-row flex-item">
    
    <svg {key} id="treeSVG" class="flex-item" viewBox={viewBoxDimensions} use:visTools.initPanzoom>

      <!-- links/edges  -->
      {#each treeLayout.linksShifted as link}
        <path {key}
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

      <!-- nodes-->
      {#each treeLayout.root.descendants() as node}
          
        <!-- g element to group node rect and all that is drawn inside of it (helps w/ positioning) -->
        <g  transform={`translate(${node.x-(nodeWidth/2)},${node.y})`} >
          <!-- outer rect representing the node -->
          <rect class="node" width={nodeWidth} height={nodeHeight} />

          <!-- g element which groups all information visualised inside the node: 
            split attr., class distribution, "button" rect that triggers the next split.  -->
          <g class="node-label" transform={`translate(${nodeWidth/2},10)`}>

            <g transform={`translate(${-nodeWidth/4},30)`} >

              <!-- Translate following rect to simulate padding in y-direction -->
              <rect width={nodeWidth/2} height={15} /> 

              <!-- ADD SMALLER RECTS, ONE FOR EACH ENTRY tv OF targetValues -->
              {#each targetValues as tv}
                <rect x={shiftClassDistributionRects(node,targetValues)[tv]}
                      width={(node.data.classDistribution[tv]/node.data.numSamples)*(nodeWidth/2)} 
                      height=15 
                      style={classDistRectStyle(tv)} />
              {/each}
              <!-- Add text inside and underneath the smaller rects: number of samples 
                belonging to each class (inside), corresponding class name (underneath). -->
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

            <!-- "Button" in the form of a rectangle -- only shown in leaf nodes that can be split further. -->
            {#if !node.children}

              <!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
              <g transform={`translate(-25,${nodeHeight-40})`} onclick={()=> console.log(node.data.id)} >
                 <!-- use:visTools.tooltip={`CLICK ME!`} -->
          
                <rect class="button" x=0 y=0 width=50 height=20 fill="grey" id="splitButton"/>

                <text class="unselectable" unselectable="on" text-anchor="middle" dominant-baseline="hanging" 
                      dx=25 dy=6 style="font: 10px sans-serif; text-align: left; fill: black; ">
                  Split
                </text>
              </g>
            {/if} 
          </g>
        </g>
      {/each}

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

  *.unselectable {
    -moz-user-select: -moz-none;
    -khtml-user-select: none;
    -webkit-user-select: none;
    /*
      Introduced in IE 10.
      See http://ie.microsoft.com/testdrive/HTML5/msUserSelect/
    */
    -ms-user-select: none;
    user-select: none;
  }

</style>