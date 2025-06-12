<!--JavaScript-->
<script>

  import { roundToMax2DecimalPlaces, roundToMax3DecimalPlaces } from '$lib/CART/helpers.js';
  import * as visTools from '$lib/vis/visToolbox.svelte.js'; // zoom and tooltips
  // import { computeShiftedLinks } from '$lib/linkShifting.js';
  import { d3TreeLayout } from './d3TreeLayout.js';
  import { DecisionTree } from './CARTstep.svelte.js';
  import Papa from 'papaparse'; // library for parsing CSV data 
  import * as d3 from 'd3';
  import pkg from 'lodash';
  const {cloneDeep} = pkg;//const { cloneDeep } = pkg;

  
  let { data } = $props();
  const { title, properties, trainingSet, testSet } = data;
  // parsedCSVtrain.data: an array of objects, each of which corresponds to one row in the CSV file of training data
  const parsedCSVtrain = Papa.parse(trainingSet, {
	    delimiter: ",",
      newline: "\n",
      header: true,
      dynamicTyping: true
    }
  );
  // parsedCSVtest.data: same as above, but for test data
  const parsedCSVtest = Papa.parse(testSet, {
	    delimiter: ",",
      newline: "\n",
      header: true,
      dynamicTyping: true
    }
  );

  // Construct a dictionary object keyed by feature names with the according feature type as value
  // (to facilitate looking up the type of a specific feature).
  const featureTypes = {};  
  Object.values(properties.features).forEach(
    (feature) => {
      console.log(`(${feature.name}, ${feature.type})`);
      featureTypes[feature.name] = feature.type;
    }
  );
  /* console.log(featureTypes);
  console.log(properties.features); */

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
                                + (node.data.trainClassDistribution[targetValues[k-1]]/node.data.numTrainSamples)
                                  * ((nodeWidth+15)*0.8);
    }
    return shifts;
  };

   


  /* JUST SOME INSPECTION STUFF */
  console.log("Loaded training data:");
  console.log(parsedCSVtrain.data);
  console.log("Loaded test data:");
  console.log(parsedCSVtest.data);
  console.log("Properties:");
  console.log(properties);


  // Preview CART Split on the selected node: triggered when the user clicks the button "Show split preview" 
  // inside a node.
  // - Opens a panel to the left (the "Split Preview") that shows the user an overview over the available split features together
  //   with the optimal split point (threshold) that yields the lowest Weighted Gini Impurity,
  // - Pushes splitNodeId to the splitHistory to facilitate cancelling and, once the split is confirmed, undoing,
  // - Populates the "Split Preview" with the data mentioned above by calling CARTEvaluateFeatures on the decisionTree,
  // - Performs the CART splitting step (preliminary, i.e. just a preview until confirmed by the user)
  //   with the default/suggested parameters determined by CARTEvaluateFeatures,
  // - Recomputes treeLayout on the updated decisionTree (for the tree preview to the right).
  
  function previewSplitFromNode(splitNodeId) {

    // Open Split Preview (left panel)
    splitPreviewVisible = true;
    console.log("Split Preview opened: " + splitPreviewVisible);
    selectedSplitNode = splitNodeId;
    
    // Save splitNodeId in splitHistory to facilitate Cancel and Undo
    splitHistory.push(splitNodeId);

    // "Pretend" to do a CART splitting step: only do the first part, i.e. determine the Objects thresholds,
    // weightedGinis(, and splitResults), without making the updates to the tree.
    // If/Else to choose method for handling categorical attributes ("special" binary vs. multiway splits)
    if (binaryCatSplits) {
      ({ weightedGinis, thresholds, splitResults, suggestedSplit } = 
                                        decisionTree.CARTEvaluateFeaturesBinaryCat(splitNodeId));
    } else { 
      // do multiway splits on categorical features
      ({ weightedGinis, thresholds, splitResults, suggestedSplit } = 
                                        decisionTree.CARTEvaluateFeatures(splitNodeId));
    }

    // Set selectedSplitFeatureName to be the current optimal feature (the one that yields the lowest Weighted Gini Impurity).                                                    
    selectedSplitFeatureName = suggestedSplit.featureName;

    console.log("Previewing split on node: " + splitNodeId);
    console.log("Object.entries(weightedGinis).toSorted((a,b)=>a[1]-b[1]): ");
    console.log(Object.entries($state.snapshot(weightedGinis)).toSorted((a, b) => a[1] - b[1]));
    console.log("thresholds:");
    console.log($state.snapshot(thresholds));
    console.log("suggestedSplit:");
    console.log($state.snapshot(suggestedSplit));
    console.log(`selectedSplitFeatureName: ${$state.snapshot(selectedSplitFeatureName)}`);

    
    // Actually do the CART splitting step (preliminary, i.e. just preview until confirmed by the user)
    // with the default parameters, i.e. split feature and threshold taken from suggestedSplit, i.e. 
    // the ones determined as optimal by CART
    // If/Else to choose method for handling categorical attributes ("special" binary vs. multiway splits)
    if (binaryCatSplits) {
      // "special" binary splits on categorical attributes
      decisionTree.CARTSplitNodeBinaryCat(splitNodeId, selectedSplitFeatureName, suggestedSplit.threshold);
    } else {
      // original version w/ multiway splits on cat. features
      decisionTree.CARTSplitNode(splitNodeId, selectedSplitFeatureName, suggestedSplit.threshold); 
    }

    console.log(`CARTSplitNode(${splitNodeId}, ${selectedSplitFeatureName}, ${suggestedSplit.threshold}) finished - Updated decisionTree:`);
    console.log("- nextFreeId : " + decisionTree.nextFreeId);
    console.log("- root: ");
    console.log(decisionTree.root);

    // Recompute the layout of the tree, on the updated decisionTree 
    treeLayout = d3TreeLayout( 
                  decisionTree.root, // only contains the initialised root node at this moment
                  properties.trainSamples, 
                  properties.targetValues, 
                  nodeWidth,
                  nodeHeight
    ); 

    // console.log("d3TreeLayout finished - updated treeLayout:");
    // console.log($state.snapshot(treeLayout));

  }

  // splitFeatureName or whole feature object, i.e. name + type?

  // Preview CART Split on the selected node: triggered when the user chooses another split feature in the dropdown.
  // ◦ Deletes the preliminary split done with the previous configuration of parameters by calling undoLastSplit(),
  // ◦ Performs the new split with the updated configuration of split feature and threshold,
  // ◦ Recomputes the treeLayout for the updated decisionTree.

  function previewSplitFromFeatureSelection(splitNodeId, splitFeatureName, threshold) {

    // Already set in this case (since split preview is already open)
    // selectedSplitNode = splitNodeId;
    // splitPreviewVisible = true;

    // "Undo" the last (in this case, previewed/preliminary) split (in order to replace it with the new one 
    // on the same node but with a different feature (and/or threshold, in the future, maybe)).
    undoLastSplit();
    
    // Save splitNodeId in splitHistory to facilitate Cancel and Undo
    // NOTE: It seems somewhat nonsensical to pop and push the same node id again and again, 
    // but it is necessary to avoid case distinctions in the Undo method.
    splitHistory.push(splitNodeId);

    // "Pretend" to do a CART splitting step: only do the first part, i.e. determine the Objects thresholds,
    // weightedGinis(, and splitResults), without making the updates to the tree.
    /* 
    ({ weightedGinis, thresholds, splitResults, suggestedSplit } = 
                                                            decisionTree.CARTEvaluateFeatures(splitNodeId));
    
    console.log("Previewing split on node:" + splitNodeId);
    console.log("Object.entries(weightedGinis).toSorted((a,b)=>a[1]-b[1]): ");
    console.log(Object.entries($state.snapshot(weightedGinis)).toSorted((a, b) => a[1] - b[1]));
    console.log("thresholds:");
    console.log($state.snapshot(thresholds));
    console.log("suggested split:");
    console.log($state.snapshot(suggestedSplit));
    console.log(`selectedSplitFeatureName: ${$state.snapshot(selectedSplitFeatureName)}`);
    */
    
    // Actually do the CART splitting step (preliminary, i.e. just preview until confirmed by the user)
    // with the _chosen_ parameters, i.e. selectedSplitFeatureName and the corresponding threshold
    // decisionTree.CARTSplitNode(splitNodeId, selectedplitFeatureName, thresholds[selectedSplitFeatureName]);
    // Use appropriate CART Split function, depending on whether binaryCatSplits is true or not
    if (binaryCatSplits) {
      decisionTree.CARTSplitNodeBinaryCat(splitNodeId, splitFeatureName, threshold);
    } else {
      decisionTree.CARTSplitNode(splitNodeId, splitFeatureName, threshold);
    }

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
  }


  // Fallunterscheidung nach splitPreviewVisible:
  //   • Falls getriggert durch Klick in Knoten (<=> splitPreviewVisible === false):
  //       ◦ öffne Split Preview links (splitPreviewVisible = true)
  //   • Falls getriggert durch onchange in split feature selection (<=> splitPreviewVisible === true):
  //       ◦ (split preview links ist schon offen)
  //       ◦ rufe undoLastSplit() auf
  //   • macht das, was jetzt split(…) macht (abgesehen von erster und letzter Zeile), inkl. push von selectedSplitNode auf splitHistory
  //   • setzt zusätzlich Flag isPreview in den Kindern auf 1

  function previewSplit2(splitNodeId, splitFeature, threshold) {

    // Check from where the preview was triggered:
    // - by clicking button inside node splitNodeId? <=> splitPreviewVisible === false, or
    // - by change of selectedSplitFeatureName in the corresponding dropdown? <=> splitPreviewVisible === true.
    if (splitPreviewVisible === false) { // function triggered by clicking button inside node
      splitPreviewVisible = true;
    } else { // function triggered by change of selectedSplitFeatureName
      // "Clear the slate" - delete the previously previewed split
      undoLastSplit(); 
    }

    // .... MERGE THIS FUNCTION WITH THE ONE ABOVE!

    selectedSplitNode = splitNodeId;

  }

  // Undo the last Split 
  // -- is called when user clicks the undo button
  // -- can only be called when split preview is closed, i.e. no new split is currently under construction
  function undoLastSplit() {

    console.log("Called undoLastSplit()");
    console.log("splitHistory: " + splitHistory);
    // console.log("decisionTree.root:")
    // console.log(decisionTree.root);
    console.log("decisionTree.nextFreeId:")
    console.log(decisionTree.nextFreeId);
    console.log("Node ids in treeLayout: " + treeLayout.root.descendants().map(node => node.data.id));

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
    console.log("decisionTree.root after undoing the last split: ");
    console.log(decisionTree.root);
    console.log("decisionTree.nextFreeId after undoing the last split: " + decisionTree.nextFreeId);

    // Recompute the layout of the tree, on the updated decision tree 
    treeLayout = d3TreeLayout( 
                   decisionTree.root, // only contains the initialised root node at this moment
                   properties.trainSamples, 
                   properties.targetValues, 
                   nodeWidth,
                   nodeHeight
    ); 
    
    console.log("Node ids in treeLayout after undoing last split: " + treeLayout.root.descendants().map(node => node.data.id));

    // selectedSplitNode = splitNodeOptions.length ? splitNodeOptions[0] : null;
    // selectedSplitNode = null;
  }

  // Cancel the split that is currently under construction 
  // -- is called when user clicks the cancel button inside the split preview
  // -- can only be called when split preview is open, i.e. a new split is currently under construction
  function cancelSplit() {

    console.log(`Cancelling split on node ${selectedSplitNode}...`);
    // We're calling undoLastSplit() to undo the previewed split (the one under construction) -- the only
    // difference is that the flags "isPreview" inside the children of the split node are true, while they
    // are false in the children of a finalised/confirmed split.
    undoLastSplit();
    // Close split preview, since it is still open when cancelSplit() is called.
    splitPreviewVisible = false;

    console.log("Split cancelled.");
  }

  // Confirm the split that is currently under construction 
  // -- is called when user clicks the Confirm button inside the split preview
  // -- can only be called when split preview is open, i.e. a new split is currently under construction
  function confirmSplit(splitNodeId) {
    // Split on splitNodeId has already been done, albeit only as a preview: structure of 
    // decisionTree is already up to date, so is treeLayout.
    // We only need to change the "isPreview" flags in the children of splitNodeId, both in 
    // decisionTree _and_ in treeLayout.
    
    // change flags in children of splitNodeId in decisionTree:
    const splitNode = decisionTree.findNode(splitNodeId);

    console.log(`Changing 'isPreview' flags in children of node ${splitNodeId} in decisionTree to false`);

    splitNode.children.forEach(child => {
      // console.log(`- setting 'isPreview' = false for node ${child.id}`);
      child.isPreview = false;
    });

    // Change flags in children of selectedSplitNode in treeLayout:

    // One way to access/find the children of splitNodeId in treeLayout could be to
    // filter treeLayout.root.descendants() by comparing their ids to those of splitNode.children:
    const childIds = splitNode.children.map(child => child.id);
    const childrenOfSplitNode = treeLayout.root.descendants().filter(node => childIds.includes(node.data.id));

    // console.log(`childIds: ${childIds}, children of split Node: ${childrenOfSplitNode}`);

    console.log(`Changing 'isPreview' flags in children of node ${splitNodeId} in treeLayout to false (node ids ${childIds})`);

    childrenOfSplitNode.forEach( child => {
      // console.log(`- setting 'isPreview' = false for node ${child.data.id}`);
      child.data.isPreview = false;
    });
    
    console.log(`Confirmed split of node ${selectedSplitNode} on feature "${selectedSplitFeatureName}" with threshold ${thresholds[selectedSplitFeatureName]}.`);
   
    // Reset selectedSplitNode and selectedSplitFeatureName.
    selectedSplitNode = null;
    selectedSplitFeatureName = null;
    console.log(`selectedSplitFeatureName reset to ${selectedSplitFeatureName} by Confirm function`);

    // Close split preview, manipulating split parameters is done.
    splitPreviewVisible = false;
  }

/********** EVALUATION (Confusion Matrix - Training Set) **********/

  /** Accuracy function **/
  // Parameter "train" is boolean, if true -> use training set, else test set 
  // (for confusion matrix and number of samples)
  function computeAccuracy(confusionMatrix, train=true) {
    // Accuracy: compute sum of all diagonal entries and divide that by properties.trainSamples
    let accuracy = 0;
    for (const tv of targetValues) {
      accuracy += confusionMatrix[tv][tv];
    }
    // if "train", divide by total number of training samples, else by total number of test samples
    accuracy /= train ? properties.trainSamples : properties.testSamples;

    return accuracy;
  }

  /** Precision function **/
  function computePrecision(confusionMatrix) {
    // Precision: make array of same length as targetValues, populate with precision value per class

    const targetValues = Object.keys(confusionMatrix);
    const precisions = new Object();
    let sumAlongRow = new Object();

    console.log("sum along row");
    console.log(sumAlongRow); 
    
    for (const k of targetValues) {
      sumAlongRow[k] = 0;
      for (const j of targetValues) {
        sumAlongRow[k] += confusionMatrix[k][j]; 
      }
      console.log("Computing precision for class " + k);
      console.log("- sum along row: " + sumAlongRow[k]);
      console.log("- diagonal entry " + confusionMatrix[k][k]);
      console.log("-> resulting precision: " + confusionMatrix[k][k] + " divided by " + sumAlongRow[k])
      precisions[k] = confusionMatrix[k][k] / sumAlongRow[k];
    }
    return precisions;
  }

  /** Recall function **/
  function computeRecall(confusionMatrix) {
    // Recall: make array of same length as targetValues, populate with recall value per class
    const targetValues = Object.keys(confusionMatrix);
    const recalls = new Object();
    let sumAlongCol = new Object(); 
    
    for (const k of targetValues) {
      sumAlongCol[k] = 0;
      for (const i of targetValues) {
        sumAlongCol[k] += confusionMatrix[i][k]; 
      }
      console.log("Computing recall for class " + k);
      console.log("- sum along column: " + sumAlongCol[k]);
      console.log("- diagonal entry " + confusionMatrix[k][k]);
      console.log("-> resulting precision: " + confusionMatrix[k][k] + " divided by " + sumAlongCol[k])
      recalls[k] = confusionMatrix[k][k] / sumAlongCol[k];
    }
    return recalls;
  }

  /** F-score function **/
  function computeFScores(precisionDict, recallDict) {
    // F-scores: make array of same length as targetValues, populate with F-score value per class
    const targetValues = Object.keys(precisionDict);
    console.log(targetValues);
    console.log(Object.keys(recallDict));
    const fscores = new Object();
    
    for (const k of targetValues) {
      fscores[k] = 2 * ( (precisionDict[k]*recallDict[k]) / (precisionDict[k]+recallDict[k]) );      
    }
    
    return fscores;
  }
    
  /** Make Confusion Matrix for Training Set **/
  // Function that computes the entries for the training set confusion matrix.
  // Needs to be run every time the tree changes, that is:
  //  - at the start, i.e. when the page is set up
  //  - when user presses the "Preview split" button inside a node (= when Split Preview is opened)
  //  - when the selected split feature changes (dropdown inside Split Preview)
  //  - when the split is confirmed ???? -- this shouldn't actually change anything
  //  - when the "Undo" button is used to undo the last split
  function updateConfMatTrainSet() {
    
    const confMatTrainSet = {};

    // Initialise all entries with zero
    for (const key1 of targetValues) {
      confMatTrainSet[key1] = {};
      for (const key2 of targetValues) {
        confMatTrainSet[key1][key2] = 0; 
      }
    }

    console.log(Object.keys(confMatTrainSet))
    console.log(targetValues)

    // Populate "inner" cells (# of (mis)classifications) with actual values by iterating over 
    // all leaves of the current tree and over all targetValues (classes)
    for (const node of treeLayout.root.leaves()) {
      const predClass = node.data.classLabel;
      for (const tv of targetValues) {
        confMatTrainSet[predClass][tv] += node.data.trainClassDistribution[tv];
      }
    }

    console.log(confMatTrainSet);

    // Compute accuracy from entries:
    const accuracy = computeAccuracy(confMatTrainSet, true);
    // Compute precision for each row:
    const precisionDict = computePrecision(confMatTrainSet);
    // Compute recall for each column:
    const recallDict = computeRecall(confMatTrainSet);
    // Compute F-score for each diagonal cell:
    const fScoreDict = computeFScores(precisionDict, recallDict);      

    // console.log("Precisions:");
    // console.log(precisionDict);
    // console.log("Recalls:");
    // console.log(recallDict);
    
    // Return object that contains the confusion matrix (inner entries) and all derived measures:
    // accuracy (float number), precisions, recalls, and fscores (all of same length as targetValues)
    return {confMatTrainSet, accuracy, precisionDict, recallDict, fScoreDict};
  }

  /** Make Confusion Matrix for Test Set **/
  // Function that computes the entries for the test set confusion matrix.
  // Needs to be run every time the tree changes, that is, every time updateConfMatTrainSet is run.
  function updateConfMatTestSet() {
    
    const confMatTestSet = {};

    // Initialise all entries with zero
    for (const key1 of targetValues) {
      confMatTestSet[key1] = {};
      for (const key2 of targetValues) {
        confMatTestSet[key1][key2] = 0; 
      }
    }

    console.log(Object.keys(confMatTestSet))
    console.log(targetValues)

    // Populate "inner" cells (# of (mis)classifications) with actual values by iterating over 
    // all leaves of the current tree and over all targetValues (classes)
    for (const node of treeLayout.root.leaves()) {
      const predClass = node.data.classLabel;
      for (const tv of targetValues) {
        confMatTestSet[predClass][tv] += node.data["testClassDistribution"][tv];
      }
    }

    console.log(confMatTestSet);

    // Compute accuracy from entries:
    const accuracy = computeAccuracy(confMatTestSet, false); // param. train==false -> use test set
    // Compute precision for each row:
    const precisionDict = computePrecision(confMatTestSet);
    // Compute recall for each column:
    const recallDict = computeRecall(confMatTestSet);
    // Compute F-score for each diagonal cell:
    const fScoreDict = computeFScores(precisionDict, recallDict);      

    // console.log("Precisions:");
    // console.log(precisionDict);
    // console.log("Recalls:");
    // console.log(recallDict);
    
    // Return object that contains the confusion matrix (inner entries) and all derived measures:
    // accuracy (float number), precisions, recalls, and fscores (all of same length as targetValues)
    return {confMatTestSet, accuracy, precisionDict, recallDict, fScoreDict};
  }

  /** Make Confusion Matrix (Train/Test Set) **/
  // Function that computes the confusion matrix entries; parameter train is boolean, 
  // if true, train set confusion matrix is built, if false, test set confusion matrix.
  // Needs to be run every time the tree changes, for both train and test set each time.
  function updateConfusionMatrix(train=true) {
    
    const confMat = {};

    // Initialise all entries with zero
    for (const key1 of targetValues) {
      confMat[key1] = {};
      for (const key2 of targetValues) {
        confMat[key1][key2] = 0; 
      }
    }

    console.log(Object.keys(confMat))
    console.log(targetValues)

    // Build string "trainClassDistribution" or "testClassDistribution" depending on which
    // property of node.data is needed (for train or test set confusion matrix).
    const classDistr = `${train?"train":"test"}ClassDistribution`;
    // const classDistr = (train ? "train" : "test") + "classDistribution";

    console.log(`classDistr: ${classDistr}`);

    // Populate "inner" cells (# of (mis)classifications) with actual values by iterating over 
    // all leaves of the current tree and over all targetValues (classes)
    for (const node of treeLayout.root.leaves()) {
      const predClass = node.data.classLabel;
      for (const tv of targetValues) {
        confMat[predClass][tv] += node.data[classDistr][tv];
      }
    }

    console.log(confMat);

    // Compute accuracy from entries:
    const accuracy = computeAccuracy(confMat, false); // param. train==false -> use test set
    // Compute precision for each row:
    const precisionDict = computePrecision(confMat);
    // Compute recall for each column:
    const recallDict = computeRecall(confMat);
    // Compute F-score for each diagonal cell:
    const fScoreDict = computeFScores(precisionDict, recallDict);      

    // console.log("Precisions:");
    // console.log(precisionDict);
    // console.log("Recalls:");
    // console.log(recallDict);
    
    // Return object that contains the confusion matrix (inner entries) and all derived measures:
    // accuracy (float number), precisions, recalls, and fscores (all of same length as targetValues)
    return {confMat, accuracy, precisionDict, recallDict, fScoreDict};
  }




/*************************** MAIN ********************************/

  /* Decision Tree + Layout Initialisation */
  // - Creates the decision tree for the first time (i.e. the DecisionTree object that is visualised 
  //   w/ d3TreeLayout -- after initialisation, it consists of only the root node).
  // - Computes the layout of the initial tree using the d3TreeLayout algorithm.

  let decisionTree = (
    new DecisionTree(
      parsedCSVtrain.data,          // param: trainSamples - data associated w/ the node, here: all data
      parsedCSVtest.data,           // param: testSamples - data associated w/ the node, here: all data
      properties.features,          // param: features - list of features (each w/ type) of the classification problem
      properties.catFeatureValues,  // param: catFeatureValues - dict that contains the list of values for each categorical feature
      properties.target,            // param: target; name of the target variable 
      properties.targetValues,      // param: targetValues; list of possible values of the target variable (= classes)
    )
  );

  // let decisionTreePreview = cloneDeep(decisionTree);
  
  console.log("Initialised decisionTree:");
  console.log(decisionTree);
  
  /* console.log("decisionTreePreview:");
  console.log($state.snapshot(decisionTreePreview.nextFreeId));*/
  
  /* console.log("Changing nextFreeId to 5 in decisionTreePreview to see if decisionTree is also affected:");
  decisionTreePreview.nextFreeId = 5;
  console.log($state.snapshot(decisionTreePreview.nextFreeId));
  console.log($state.snapshot(decisionTree.nextFreeId)); */
  
  // $inspect(decisionTree);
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
  console.log($state.snapshot(treeLayout));
  // $inspect(treeLayout);

  // console.log(treeLayout.root.descendants().map(node => node.data.id));

  // Build template literal for SVG viewBox dimensions
  let viewBoxDimensions = $derived(`${treeLayout.x0-(treeLayout.dx/2)} ${-treeLayout.dy/4} ${treeLayout.width} ${treeLayout.height+(treeLayout.dx)}`);

  console.log("viewBoxDimensions: ");
  // console.log($state.snapshot(viewBoxDimensions));
  $inspect(viewBoxDimensions);

  /* Declarations for dropdown menu (split node selection): */
  let splitNodeOptions = $derived(
    treeLayout.root.descendants()
      .filter(node => (node.data.impurity > 0) && (!node.children))
      .map(node => node.data.id)
  );
  console.log(`Initialised splitNodeOptions: ${$state.snapshot(splitNodeOptions)}`);

	let selectedSplitNode = $state();
  console.log(`Initialised selectedSplitNode: ${$state.snapshot(selectedSplitNode)}`);
  /* End of declarations for dropdown menu. */

  /* Track the splits that were done --> Undo button */
  const splitHistory = $state([]);

  /* Declare the variables needed for the Split Preview */
  let weightedGinis = $state({});
  console.log("Initialised weightedGinis:");
  console.log($state.snapshot(weightedGinis));
  let thresholds = $state();
  let splitResults = $state();
  let suggestedSplit = $state();
  let splitPreviewVisible = $state(false);

  // Variable bound to checkbox that lets the user choose whether to do 
  // multiway or "special" binary splits on categorical attributes.
  let binaryCatSplits = $state(false);

  /* Declarations for dropdown menu (split node selection): */
  // let splitFeatureOptions = properties.features;
  // console.log(splitFeatureOptions);
  let splitFeatureOptions = $derived(Object.entries(weightedGinis).toSorted((a,b) => a[1]-b[1]));
  // $inspect(splitFeatureOptions);
  console.log("Initialised splitFeatureOptions:");
  console.log($state.snapshot(splitFeatureOptions));

	let selectedSplitFeatureName = $state();
  console.log("selectedSplitFeatureName: " + $state.snapshot(selectedSplitFeatureName));
  //$inspect(selectedSplitFeatureName);
  /* End of declarations for dropdown menu. */

  // Initialise contents of confusion matrix (training set):
  // let trainSetEval = $state(updateConfMatTrainSet());
  // let testSetEval = $state(updateConfMatTestSet());
  let trainSetEval = $state(updateConfusionMatrix(true));
  let testSetEval = $state(updateConfusionMatrix(false));

</script>


<!-- HTML -->
<div class="flex-column" style="width: 100%; height: 100%;">

  <div class="flex-row">

    

    <div class="flex-item" style="display: flex; justify-content: center;">
      <!-- Title -->
      <h1>{title}</h1>
    </div>

    
    

    
  </div>

  <!-- Everything below the title -->
  <div class="flex-row flex-item">

    <!-- Column containing the Dropdown and the info about the current split -->
    <div class="flex-column">

      <div style="display: flex; justify-content: left;">
        <!-- Undo button -->
        <button style="margin: 2px; align-self: flex-start;"
                type="button" 
                disabled={splitHistory.length === 0 || splitPreviewVisible }
                onclick={() => {
                  undoLastSplit();
                  // trainSetEval = updateConfMatTrainSet();
                  // testSetEval = updateConfMatTestSet();
                  trainSetEval = updateConfusionMatrix(true);
                  testSetEval = updateConfusionMatrix(false);
                }}>
          Undo last split
        </button>
        <!--  -->
        <div>
          <input id="catsplit-checkbox" 
                 type="checkbox" 
                 bind:checked={binaryCatSplits} 
                 disabled={splitHistory.length !== 0} />
          <label for="catsplit-checkbox">Do binary splits on cat. attr.</label>
        </div>
      </div>
      

      <div id="split-preview" class="flex-item">

        <!-- Current split info -->
        {#if splitPreviewVisible}
          
          
          <div class="flex-row">
            <div>
              <p class="split-preview" >
                Split Preview &ndash; Node {selectedSplitNode}
              </p>

              Features:
              <ul class="split-preview">
                {#each Object.entries(weightedGinis).toSorted((a,b) => a[1]-b[1]) as [featureName, weightedGini]}
                  <li>
                    {featureName} &ndash; {featureTypes[featureName]}
                    <ul>
                      {#if featureTypes[featureName] === "numerical"}
                        <!-- thresholds[featureName] contains a number -->
                        <li>suggested threshold: {roundToMax3DecimalPlaces(thresholds[featureName])}</li>
                      {:else if featureTypes[featureName] === "categorical" && binaryCatSplits}
                        <!-- thresholds[featureName] contains a string (1 category) -->
                        <li>suggested threshold: {thresholds[featureName]}</li>
                      {:else}
                        <!-- thresholds[featureName] contains a list of strings (categories) -->
                        <li>values: {thresholds[featureName].join("/")}</li>
                      {/if}
                      <li>weighted Gini impurity: {roundToMax3DecimalPlaces(weightedGini)}</li>
                    </ul>
                  </li>
                {/each}
              </ul>
            </div>

            <button type="button" id="cancel-button" 
                    onclick={() => {
                        cancelSplit(); 
                        // trainSetEval = updateConfMatTrainSet();
                        // testSetEval = updateConfMatTestSet();
                        trainSetEval = updateConfusionMatrix(true);
                        testSetEval = updateConfusionMatrix(false);
                      } 
                    } >
              &times;
            </button>
          </div>

          Selected options:
          <ul class="selected-options">
            <li>Feature name: {selectedSplitFeatureName}</li>
            <li>Feature type: {featureTypes[selectedSplitFeatureName]}</li>
            {#if featureTypes[selectedSplitFeatureName] === "numerical" || binaryCatSplits}
              <li>Split point: {thresholds[selectedSplitFeatureName]}</li>
            <!-- {:else if featureTypes[selectedSplitFeatureName] === "categorical" && binaryCatSplits} -->
              <!-- <li>Split point: {thresholds[selectedSplitFeatureName]}</li> -->
            {:else}
              <li>Split categories: {thresholds[selectedSplitFeatureName].join("/")}</li>
            {/if}
            <!-- 
            <li>Resulting subset sizes for child nodes:
              <ol>
                {#each splitResults[selectedSplitFeatureName] as childSubset}
                  <li>{childSubset.length}</li>
                {/each}
              </ol>
            </li> 
            -->
          </ul>

            <!-- Dropdown -->
        <!-- <div class="flex-item"> -->

          <!-- Dropdown menu w/ split-button -->
          <div id="splitFeatureSelector">
            <!-- Dropdown menu of possible split features -->
            Select split feature:
            <select bind:value={selectedSplitFeatureName}
              disabled={splitFeatureOptions.length === 0}
              onchange={() => {
                console.log(selectedSplitFeatureName);
                previewSplitFromFeatureSelection(selectedSplitNode, selectedSplitFeatureName, thresholds[selectedSplitFeatureName]);
                // trainSetEval = updateConfMatTrainSet();
                // testSetEval = updateConfMatTestSet();
                trainSetEval = updateConfusionMatrix(true);
                testSetEval = updateConfusionMatrix(false);
              }}
              style="text-align: center; text-align-last: center; font-size: 12px;">
              <!-- {#if splitNodeOptions.length === 0}
                <option value={null}>---</option>
              {/if} -->
              <!-- <option value={null}>Select...</option> -->
              {#each splitFeatureOptions as splitFeature}
                <!-- onclick={previewSplit(selectedSplitNode)} -->
                <option value={splitFeature[0]}>
                  {splitFeature[0]} - {roundToMax3DecimalPlaces(splitFeature[1])}
                </option>
              {/each}
            </select>        

            <div class="button-group">
              <button type="button" 
                      onclick={() => confirmSplit(selectedSplitNode) } 
                      disabled={selectedSplitFeatureName === null} >
                Confirm
              </button>
              
              <!-- 
              <button type="button" onclick={() => cancelSplit() } >
                Cancel
              </button>
              -->
            </div>
          
          </div>
          
        <!-- </div> -->


        {/if}

      </div>
      
    </div>

    <!-- Main View (Tree Visualisation) -->
    <div class="flex-item" style="overflow: hidden;">

      <!-- Tree Vis -->  
      <svg id="treeSVG" viewBox={viewBoxDimensions} style="width:100%; height:100%;" use:visTools.initPanzoom>

        <!-- links/edges  -->
        {#each treeLayout.linksShifted as link}
          <path
            style={`fill: none; stroke: ${color(link.classLabel)}; stroke-width: ${link.value * treeLayout.linkWidthFactor};`}
            d={`M${link.x0},${link.y0} C${link.x0},${(link.y1+link.y0)/2} ${link.x1},${(link.y1+link.y0)/2} ${link.x1},${link.y1}`}
            use:visTools.tooltip={() => link.value ? `${link.decisionInSource}<br>${link.value} ${link.value===1?"sample":"samples"}`:''}
          />
          {#if link.value > 0}
            <text text-anchor="middle" x={link.x1} y={link.y1} dy=-10 >
              {link.classLabel.slice(0,3)}
            </text>
          {/if}
        {/each}

        <!-- nodes-->
        {#each treeLayout.root.descendants() as node}
            
          <!-- g element to group node rect and all that is drawn inside of it (helps w/ positioning) -->
          <g transform={`translate(${node.x-((nodeWidth+15)/2)},${node.y})`} >
            <!-- outer rect representing the node -->
            <rect class="node {node.data.isPreview ? 'preview' : ''}" 
                  width={nodeWidth+15} 
                  height={nodeHeight} 
                  rx="10"
                  style={`fill: ${color(node.data.classLabel)}; opacity: ${(node.data.trainClassDistribution[node.data.classLabel]/node.data.numTrainSamples)*(node.data.trainClassDistribution[node.data.classLabel]/node.data.numTrainSamples)};`}
            />
            
            <!-- Node id -->
            <text class="node-id {node.data.isPreview ? 'preview' : ''}" 
                  text-anchor="start" dominant-baseline="hanging" 
                  dx=4 dy=4 >
                {node.data.id}
            </text>


            <!-- g element which groups all information visualised inside the node: 
              split predicate, class distribution, "button" rect that triggers the next split.  -->
            <g class="node-label" transform={`translate(${(nodeWidth+15)/2},10)`}>

              <!-- Display isPreview flag, for testing purposes. -->
              <text text-anchor="middle" dominant-baseline="hanging" 
                    dx=0 dy=2 style="font: 10px sans-serif; text-align: left; fill: black; ">
                  isPreview: {node.data.isPreview} – {node.data.classLabel}
              </text>

              <!-- Display split predicate (i.e. decision corresponding to this branch from the parent) for all nodes except the root -->
              {#if node.parent}
                <text text-anchor="middle" dominant-baseline="hanging" 
                      dx=0 dy=16 style="font: 10px sans-serif; text-align: left; fill: black; ">
                    {node.data.splitPredicate}
                </text>
              {/if}
              
              <!-- Class distribution bar + corresponding class labels underneath -->
              <g transform={`translate(${-(nodeWidth+15)*0.4},30)`} >

                <!-- Translate following rect to simulate padding in y-direction -->
                <rect width={(nodeWidth+15)*0.8} height={15} /> 

                <!-- ADD SMALLER RECTS, ONE FOR EACH ENTRY tv OF targetValues -->
                {#each targetValues as tv}
                  <rect x={shiftClassDistributionRects(node,targetValues)[tv]}
                        width={(node.data.trainClassDistribution[tv]/node.data.numTrainSamples)*((nodeWidth+15)*0.8)} 
                        height=15 
                        style={`stroke-width: 0px; fill: ${color(tv)};`} />
                {/each}
                <!-- Add text inside and underneath the smaller rects: number of trainSamples 
                  belonging to each class (inside), corresponding class name (underneath). -->
                {#each targetValues as tv}
                  {#if node.data.trainClassDistribution[tv] > 0}
                    <text text-anchor="middle" dominant-baseline="auto" dy=12 
                          dx={shiftClassDistributionRects(node,targetValues)[tv]+(node.data.trainClassDistribution[tv]/node.data.numTrainSamples)*((nodeWidth+15)*0.4)} 
                          style="font: 10px sans-serif; text-align: left; fill: white; ">
                      {node.data.trainClassDistribution[tv]}
                    </text>
                    <text text-anchor="middle" dominant-baseline="auto" dy=30
                          dx={shiftClassDistributionRects(node,targetValues)[tv]+(node.data.trainClassDistribution[tv]/node.data.numTrainSamples)*((nodeWidth+15)*0.4)} 
                          style="font: 10px sans-serif; text-align: left; fill: black; ">
                      {tv.slice(0,3)}
                    </text>
                  {/if}
                {/each}
              </g>

              <!-- "Button" in the form of a rectangle -- only shown in leaf nodes that can be split further, 
                    and only once the split that introduces them to the tree is final/confirmed (<=> !splitPreviewVisible). -->
              {#if !node.children && node.data.impurity > 0 && !splitPreviewVisible}

                <!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
                <g class="button"
                   transform={`translate(-25,${nodeHeight-40})`} 
                   onclick={() => {
                      console.log(`previewSplitFromNode(${node.data.id})`);
                      previewSplitFromNode(node.data.id);
                      // trainSetEval = updateConfMatTrainSet();
                      // testSetEval = updateConfMatTestSet();
                      trainSetEval = updateConfusionMatrix(true);
                      testSetEval = updateConfusionMatrix(false);
                   }}
                ><!-- use:visTools.tooltip={"Click to preview the split"} -->
                  <rect rx=3 x=-25 y=0 width=100 height=20 fill="grey"/>
                  <text class="unselectable" unselectable="on" 
                        text-anchor="middle" dominant-baseline="hanging" 
                        dx=25 dy=5 >
                    Preview split
                  </text>
                </g>

              {/if} 
            </g>
          </g>
        {/each}

      </svg>
      
    </div>

    <!-- Evaluation View (performance measures computed on test set: accuracy, confusion matrix, ...) -->
    <div class="flex-column">

      <!-- Confusion Matrix: Training Set -->
      <div class="flex-item"> 
        <table>
          <caption>Training Set Performance</caption>
          <thead>
            <tr>
              <th scope="col" colspan={targetValues.length + 2}>← True Class →</th>
            </tr>
            <tr>
              <th scope="col">↓Predicted</th>
              {#each targetValues as trueClass}
                <th scope="col">{trueClass}</th>
              {/each}
              <th>Precision</th>
            </tr>
          </thead>
          <tbody>
            {#each targetValues as predictedClass }
              <tr>
                <th scope="row">{predictedClass}</th>
                {#each targetValues as trueClass}
                  <!-- this cell contains the number of (mis)classifications for the combination 
                    {trueClass} and {predictedClass}, and, if the cell is on the diagonal, also
                    the corresponding F1-score (harmonic mean of Precision and Recall of the class) -->
                  {#if predictedClass === trueClass}
                    <td>
                      <!-- {trainSetEval.confMatTrainSet[predictedClass][trueClass]} -->
                      {trainSetEval.confMat[predictedClass][trueClass]}
                      <br>
                      F: {roundToMax2DecimalPlaces(trainSetEval.fScoreDict[trueClass])}
                    </td>
                  {:else}
                    <td>
                      <!-- {trainSetEval.confMatTrainSet[predictedClass][trueClass]} -->
                      {trainSetEval.confMat[predictedClass][trueClass]}
                    </td>
                  {/if}  
                {/each}
                <td>
                  P: {roundToMax2DecimalPlaces(trainSetEval.precisionDict[predictedClass])}
                </td>
              </tr>
            {/each}
          </tbody>
          <tfoot>
            <tr>
              <th scope="col">Recall</th>
              {#each targetValues as trueClass}
                <td>
                  R: {roundToMax2DecimalPlaces(trainSetEval.recallDict[trueClass])}
                </td>
              {/each}
              <td style="font-weight: bold;">
                Accuracy
                <br>
                {roundToMax2DecimalPlaces(trainSetEval.accuracy)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
        
      <!-- Confusion Matrix: Test Set -->
      <div class="flex-item">
        <table>
          <caption>Test Set Performance</caption>
          <thead>
            <tr>
              <th scope="col" colspan={targetValues.length + 2}>← True Class →</th>
            </tr>
            <tr>
              <th scope="col">↓Predicted</th>
              {#each targetValues as trueClass}
                <th scope="col">{trueClass}</th>
              {/each}
              <th>Precision</th>
            </tr>
          </thead>
          <tbody>
            {#each targetValues as predictedClass }
              <tr>
                <th scope="row">{predictedClass}</th>
                {#each targetValues as trueClass}
                  <!-- this cell contains the number of (mis)classifications for the combination 
                    {trueClass} and {predictedClass}, and, if the cell is on the diagonal, also
                    the corresponding F1-score (harmonic mean of Precision and Recall of the class) -->
                  {#if predictedClass === trueClass}
                    <td>
                      <!-- {testSetEval.confMatTestSet[predictedClass][trueClass]} -->
                      {testSetEval.confMat[predictedClass][trueClass]}
                      <br>
                      F: {roundToMax2DecimalPlaces(testSetEval.fScoreDict[trueClass])}
                    </td>
                  {:else}
                    <td>
                      <!-- {testSetEval.confMatTestSet[predictedClass][trueClass]} -->
                      {testSetEval.confMat[predictedClass][trueClass]}
                    </td>
                  {/if}     
                {/each}
                <td>
                  P: {roundToMax2DecimalPlaces(testSetEval.precisionDict[predictedClass])}
                </td>
              </tr>
            {/each}
          </tbody>
          <tfoot>
            <tr>
              <th scope="col">Recall</th>
              {#each targetValues as trueClass}
                <td>
                  R: {roundToMax2DecimalPlaces(testSetEval.recallDict[trueClass])}
                </td>
              {/each}
              <td style="font-weight: bold;">
                Accuracy
                <br>
                {roundToMax2DecimalPlaces(testSetEval.accuracy)}
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
      
    </div>

  </div>

</div>

<!--CSS-->
<style>

  * {
    font-family: Ubuntu, Helvetica, Arial, sans-serif;
    font-size: 14px;
  }

  .flex-column {
    margin: 0;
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
    margin: 0;
    display: flex;
    flex-direction: row;
    /*gap: 10px;*/
    /* padding: 8px; */
    box-sizing: border-box;
  }

  .flex-item {
    flex: 1;
    border: solid 1px black;
    padding: 2px;
    margin: 0px;
    /* background-color: whitesmoke; */
  }

  #split-preview {
    padding-left: 10px;
    align-content: space-around;
  }

  /* All elements of class "split-preview", affects <b> and <ul> in split preview column. */
  .split-preview {

    align-self: center;
    /* font-size: 12px; */
    text-align: left;
    fill: black;
    

    
  }

  ul {
    padding-left: 12px;
    padding-bottom: 4px;
    padding-top: 2px;
    margin-left: 10px;   /* Adds indentation for the list */
    margin-top: 10px;     /* Controls the top margin of the list */
    margin-bottom: 10px;  /* Controls the bottom margin of the list */
    font-weight: 600;
    
  }
  .selected-options {
    padding-bottom: 2px;
    padding-top: 2px;
    font-weight: 400; 
  }

  li {
    list-style-type: circle;
    font-size: 12px;                 /* Change font size */
    color: black;                     /* Text color */
    line-height: 1;                /* Line spacing */
    margin-bottom: 10px;             /* Space between list items */
    /* padding-left: 10px; */

    & > ul {
      margin-left: 4px;
      padding-bottom: 0px;
      padding-top: 0px;
      font-weight: 400;
    }
  }

  .button-group {
    display: flex;
    justify-content: center;
    align-content: space-around;
    margin: 12px;
  }

  /* The pseudo-buttons (imitated by SVG <rect> elements with click-handler) */
  .button {

    & > rect {
      stroke-linejoin: round;
      stroke: black;
      fill: lightgrey;
      opacity: 0.5;
    }
    
    & > text {
      align-self: center;
      /* font-size: 12px; */
      text-align: left;
      fill: black;
      /* margin-bottom: 2px;
      margin-left: 2px;
      margin-right: 2px;
      margin-top: 2px; */
    }
  }

  .button:hover {
    & > rect {
      opacity: 1;
    }
  }
    
  /* The actual HTML <button> elements */
  button {
    margin: 0px 8px;
    /* font-size: 12px;  */
    text-align: left;
  }

  #cancel-button {
    width: 20px; 
    height: 20px; 
    display: flex; 
    justify-content: center; /* Centers text horizontally */
    align-items: center;     /* Centers text vertically */ 
    font-size: 20px;  
    padding: 0;
    margin: 4px;
    justify-self: end;
  }

  .container {
    display: grid;
    grid-template-columns: auto auto; /* Creates two columns */
    /* column-gap: 60px; Adds space between the elements */
  }

  h1 {
    margin: 0; 
    align-self: center;
    font-size: 36px;   
  }

  p {
    /* text-align: center; */
    font-size: 18px;
    font-weight: 600;
    margin: 0px 0px 12px 0px;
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
    stroke: dimgrey;
    opacity: 0.5; 
    fill: whitesmoke;
  }

  .node.preview {
    opacity: 1;
    stroke-width: 2;
  }

  .node-id {
    font: 14px sans-serif; 
    text-align: left; 
    fill: black; 
  }
  .node-id.preview {
    fill: firebrick;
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

  /* Table (Confusion Matrix) */
  caption {
    font-size: larger;
    font-weight: bold;
    padding: 8px 0px;
  }

  th,
  td {
    border: 1px solid rgb(160 160 160);
    padding: 8px 10px;
    text-align: center;
    width: fit-content;
    height: fit-content;
  }

</style>