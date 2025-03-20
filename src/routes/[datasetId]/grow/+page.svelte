<!--JavaScript-->
<script>

  import * as visTools from '$lib/vis/visToolbox.svelte.js'; // zoom and tooltips
  // import { computeShiftedLinks } from '$lib/linkShifting.js';
  import { CART, createHierarchy } from './CARTstepOLD.js';
  import { d3TreeLayout } from './d3TreeLayout.js';
  import { DecisionTree } from './CARTstep.svelte.js';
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


  // Function that determines the label text for nodes that are _not_ the root node
  const labelText = (node) => (
    node.parent ? (
      // check featureType of parent: 
      node.parent.data.featureType === "numerical" ?
        // if "numerical", write feature name and threshold: 
        `${node.data.feature} ≤ ${Math.round(node.data.threshold*1000)/1000}` :
        
        
        // If "categorical", write feature name and the feature value corresponding to the index of node in parent's children array:
        `${node.parent.data.feature} = ` //: [${node.data.threshold}]`

    ) : ""
  );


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

  // Preview the CART Split on the selected node: triggered when the user clicks the button "Preview Split".
  //  - Calls CART to update the tree hierarchy (adding new children to the split node and setting/updating 
  //    fields such as feature, threshold and impurity).
  //  - Calls d3treeLayout to update the tree layout. ??? or did we define this with $derived...
  // SVG is reloaded automatically since the underlying data has changed (reactivity due to $state & $derived).
  function previewSplit(splitNodeId) {

    // "Pretend" to do a CART splitting step: only do the first part, i.e. determine the Objects thresholds,
    // weightedGinis(, and splitResults), without making the updates to the tree.
    ({ weightedGinis, thresholds, suggestedSplit } = decisionTree.CARTEvaluateFeatures(splitNodeId));
    splitPreviewVisible = true;

    console.log("Previewing split on node:" + splitNodeId);
    console.log("Object.entries(weightedGinis).toSorted((a,b)=>a[1]-b[1]): ");
    console.log(Object.entries($state.snapshot(weightedGinis)).toSorted((a, b) => a[1] - b[1]));
    console.log("thresholds:");
    console.log($state.snapshot(thresholds));
    console.log("suggested split:");
    console.log($state.snapshot(suggestedSplit));

    selectedSplitNode = splitNodeId;

  }

  
  /* 
    TO DO: 
    - add a way to select the feature for splitting: 
        selectedFeature has to be defined as a variable somewhere and contain the user's selection
    - add a way to select the threshold for splitting:
        selectedThreshold has to be defined as a variable somewhere and contain the user's selection
  
    - 
  
  */

  function confirmSplit(splitNodeId, selectedFeature, selectedThreshold) {

    decisionTree.CARTSplitNode(splitNodeId, selectedFeature, selectedThreshold);

    //....
  }


  // CART Split Function: triggered when the user clicks the button to split a node.
  //  - Calls CART to update the tree hierarchy (adding new children to the split node and setting/updating 
  //    fields such as feature, threshold and impurity).
  //  - Calls d3treeLayout to update the tree layout. ??? or did we define this with $derived...
  // SVG is reloaded automatically since the underlying data has changed (reactivity due to $state & $derived).
  function split(nodeId, feature, threshold) {

    // Hide split preview.
    splitPreviewVisible = false;
    
    // Save splitNodeId in splitHistory to facilitate the undo-functionality
    splitHistory.push(nodeId);

    // Do a CART splitting step: new nodes are added to the decision tree.
    // decisionTree.CART(splitNodeId);
    decisionTree.CARTSplitNode(nodeId, feature, threshold);

    console.log("Updated decision tree -- result of CART step:");
    console.log("nextFreeId = " + decisionTree.nextFreeId);
    console.log("root = ");
    console.log(decisionTree.root);

    // Recompute the layout of the tree, on the updated decision tree 
    treeLayout = d3TreeLayout( 
                   decisionTree.root, // only contains the initialised root node at this moment
                   properties.trainSamples, 
                   properties.targetValues, 
                   nodeWidth,
                   nodeHeight
                 ); 

    selectedSplitNode = null;

    // Previous version with the dropdown menu for split node selection:
    // selectedSplitNode = splitNodeOptions.length ? splitNodeOptions[0] : null;

  }

  // Undo the last Split
  function undoLastSplit() {
    console.log("Splits were made on the following nodes so far: " + splitHistory);
    console.log("Currently, the decision tree contains the following nodes (ids):")
    console.log(decisionTree.root);
    console.log("List of node ids in the tree layout: " + treeLayout.root.descendants().map(node => node.data.id));

    const i = splitHistory.pop();
    console.log("Undoing last split made on node " + i);

    const node = decisionTree.findNode(i);
    const k = node.children.length;
    node.children = null; 
    node.feature = null; 
    node.featureType = null; 
    node.threshold = null;
    decisionTree.nextFreeId = decisionTree.nextFreeId - k;

    console.log("Split history after undoing the last split: " + splitHistory);
    console.log("Decision tree after undoing the last split: ");
    console.log(decisionTree.root);
    console.log("Next free id after undoing the last split: " + decisionTree.nextFreeId);

    // Recompute the layout of the tree, on the updated decision tree 
    treeLayout = d3TreeLayout( 
                   decisionTree.root, // only contains the initialised root node at this moment
                   properties.trainSamples, 
                   properties.targetValues, 
                   nodeWidth,
                   nodeHeight
                 ); 

    // selectedSplitNode = splitNodeOptions.length ? splitNodeOptions[0] : null;
    // selectedSplitNode = null;
  }

  /* Decision Tree + Layout Initialisation */
  // - Creates the decision tree for the first time (i.e. the DecisionTree object that is visualised 
  //   w/ d3TreeLayout -- after initialisation, it consists of only the root node).
  // - Computes the layout of the initial tree using the d3TreeLayout algorithm.

  // Unique key value (used to trigger SVG updates)
  let key = $state(0);

  let decisionTree = (
    new DecisionTree(
      parsedCSV.data,           // param: samples - data associated w/ the node, here: all data
      properties.features,      // param: features - list of features (each w/ type) of the classification problem
      properties.target,        // param: target; name of the target variable 
      properties.targetValues,  // param: targetValues; list of possible values of the target variable (= classes)
    )
  );

  console.log("decisionTree (before layouting):");
  $inspect(decisionTree);
  /* console.log(decisionTree.root);
  console.log(decisionTree.nextFreeId);
  console.log(decisionTree.findNode(0)); // should return the root
  console.log(decisionTree.findNode(3)); // should return null */


  // Compute initial tree layout.
  let treeLayout = $state(
    d3TreeLayout( 
      decisionTree.root, // only contains the initialised root node at this moment
      properties.trainSamples, 
      properties.targetValues, 
      nodeWidth,
      nodeHeight
    )
  ); 

  console.log("Initialised treeLayout:");
  $inspect(treeLayout);

  // console.log(treeLayout.root.descendants().map(node => node.data.id));

  // Build template literal for SVG viewBox dimensions
  let viewBoxDimensions = $derived(`${treeLayout.x0-(treeLayout.dx/2)} ${-treeLayout.dy/4} ${treeLayout.width} ${treeLayout.height+(treeLayout.dx)}`);

  console.log("viewBoxDimensions: ");
  $inspect(viewBoxDimensions);

  /* Declarations for dropdown menu (split node selection): */
  let splitNodeOptions = $derived(
    treeLayout.root.descendants()
      .filter(node => (node.data.impurity > 0) && (!node.children))
      .map(node => node.data.id)
  );
  $inspect(splitNodeOptions);

	let selectedSplitNode = $state();
  $inspect(selectedSplitNode);
  /* End of declarations for dropdown menu. */

  /* Declarations for dropdown menu (split node selection): */
  let splitFeatureOptions = $state(
    properties.features
  );
  $inspect(splitFeatureOptions);

	let selectedSplitFeature = $state();
  $inspect(selectedSplitFeature);
  /* End of declarations for dropdown menu. */

  /* Track the splits that were done --> Undo button */
  const splitHistory = $state([]);

  /* Declare the variables needed for the Split Preview */
  let weightedGinis = $state();
  let thresholds = $state();
  let suggestedSplit = $state();
  let splitPreviewVisible = $state(false);

</script>


<!-- HTML -->
<div class="flex-column" style="width: 100%; height: 100%;">

  <!-- Title -->
  <h1 style="margin: 0;">{ title }</h1>

  <!-- Everything below the title -->
  <div class="flex-row flex-item">

    <!-- Column containing the Dropdown and the info about the current split -->
    <div class="flex-column">

      <button type="button" disabled={splitHistory.length === 0}
                onclick={() => undoLastSplit()}>
          Undo last action
      </button>

      <!-- Current split info -->
      {#if splitPreviewVisible}

        Selected node {selectedSplitNode} -- <br> 
        Candidates for split attribute:
        <ul>
          {#each Object.entries(weightedGinis).toSorted((a,b) => a[1]-b[1]) as [feature, weightedGini]}
            <li>
              {feature}
              <ul>
                <li>suggested split point (threshold): {thresholds[feature]}</li>
                <li>weighted Gini impurity: {weightedGini}</li>
              </ul>
            </li>
          {/each}
        </ul>

        Selected options:
        <ul>
          <li>Feature: {suggestedSplit.feature}</li>
          <li>Split point: {suggestedSplit.threshold}</li>
          <li>Resulting subset sizes for child nodes:
            <ol>
              {#each suggestedSplit.subsets as subset}
                <li>{subset.length}</li>
              {/each}
            </ol>
          </li>
        </ul>

          <!-- Dropdown -->
      <!-- <div class="flex-item"> -->

        <!-- Dropdown menu w/ split-button -->
        <div id="splitFeatureSelector">
          <!-- Dropdown menu of possible split features -->
          Select a feature to split on:
          <select bind:value={selectedSplitFeature}
            disabled={splitFeatureOptions.length === 0}
            style="text-align: center; text-align-last: center;">
            <!-- {#if splitNodeOptions.length === 0}
              <option value={null}>---</option>
            {/if} -->
            <!-- <option value={null}>Select...</option> -->
            {#each splitFeatureOptions as splitFeature}
              <!-- onclick={previewSplit(selectedSplitNode)} -->
              <option value={splitFeature}>
                {splitFeature.name} - {splitFeature.type}
              </option>
            {/each}
          </select>        

          <!-- <button type="button" disabled={selectedSplitNode === null}  -->
                  <!-- onclick={() => previewSplit(selectedSplitNode) -->
                  <!-- // }> -->
            <!-- Preview Split -->
          <!-- </button> -->

          <button type="button" disabled={selectedSplitFeature === null} 
                  onclick={() => split(selectedSplitNode, selectedSplitFeature, thresholds[selectedSplitFeature.name]) } >
                  <!-- console.log(`split(${selectedSplitNode}, { name: ${selectedSplitFeature.name}, type: ${selectedSplitFeature.type} }, ${thresholds[selectedSplitFeature.name]})`) -->
            Split
          </button>
        
        </div>
        
      <!-- </div> -->


      {/if}
      
    </div>

    <!-- Tree Vis -->  
    <svg {key} id="treeSVG" class="flex-item" viewBox={viewBoxDimensions} use:visTools.initPanzoom>

      <!-- links/edges  -->
      {#each treeLayout.linksShifted as link}
        <path {key}
          style={`fill: none; stroke: ${color(link.classLabel)}; stroke-width: ${link.value * treeLayout.linkWidthFactor};`}
          d={`M${link.x0},${link.y0} C${link.x0},${(link.y1+link.y0)/2} ${link.x1},${(link.y1+link.y0)/2} ${link.x1},${link.y1}`}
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
            split predicate, class distribution, "button" rect that triggers the next split.  -->
          <g class="node-label" transform={`translate(${nodeWidth/2},10)`}>

            <!-- Display split predicate (i.e. decision corresponding to this branch from the parent) for all nodes except the root -->
            {#if node.parent}
              <text text-anchor="middle" dominant-baseline="hanging" 
                    dx=0 dy=6 style="font: 10px sans-serif; text-align: left; fill: black; ">
                  {node.data.splitPredicate}
              </text>
            {/if}

            <g transform={`translate(${-nodeWidth/4},30)`} >

              <!-- Translate following rect to simulate padding in y-direction -->
              <rect width={nodeWidth/2} height={15} /> 

              <!-- ADD SMALLER RECTS, ONE FOR EACH ENTRY tv OF targetValues -->
              {#each targetValues as tv}
                <rect x={shiftClassDistributionRects(node,targetValues)[tv]}
                      width={(node.data.classDistribution[tv]/node.data.numSamples)*(nodeWidth/2)} 
                      height=15 
                      style={`stroke-width: 0px; fill: ${color(tv)};`} />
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
            {#if !node.children && node.data.impurity > 0}

              <!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
              <g transform={`translate(-25,${nodeHeight-40})`} onclick={() => previewSplit(node.data.id)}>
              <!-- onclick={() => split(node.data.id)}  -->
                <!-- use:visTools.tooltip={`CLICK ME!`} -->
          
                <rect class="button" x=-25 y=0 width=100 height=20 fill="grey" id="splitButton"/>

                <text class="unselectable" unselectable="on" text-anchor="middle" dominant-baseline="hanging" 
                      dx=25 dy=6 style="font: 10px sans-serif; text-align: left; fill: black; ">
                  Show split preview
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
    border: dotted 5px rgba(0, 131, 11, 0.692);
    padding: 2px;
    margin: 2px;
    /* background-color: whitesmoke; */
  }

  p {
    text-align: center;
    margin: 10px 0px;
  }

  #splitNodeSelector {
    /* box-sizing: border-box; */
    padding-right: 0;
    width: auto;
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