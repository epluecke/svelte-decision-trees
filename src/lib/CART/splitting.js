import { getAttributeValues, computeTargetSharesArray } from "$lib/CART/helpers";

/* Helper functions for calculating Gini Index, Entropy, etc. */

// helper function to compute entropy of a set of trainExamples w.r.t. the given target
// function entropy(trainExamples, target = "target", targetValues) {
  
//   let tsa = computeTargetSharesArray(trainExamples, target, targetValues);
  
//   let entropy = tsa.reduce((acc, d) => acc - (d * Math.log2(d)), 0);
  
//   return entropy;
// }

// helper function to compute information gain of an attribute on a set of examples w.r.t. target
// NOTE: THIS ONLY WORKS ON CATEGORICAL ATTRIBUTES (DISCRETE VALUED)
// function informationGain(trainExamples, attribute, target = "target", targetValues) {
  
//   let gain = entropy(trainExamples, target, targetValues);
//   // Get all values that the attribute takes over _all original samples_ (not just the current trainExamples)!
//   // Reason: we need to create an empty node if there is an attribute value not present in the current trainExamples,
//   // since it might still be present in the testExamples at this node.
//   const attributeValues = getAttributeValues(trainExamples, attribute);
//   const trainSplitSubsets = {}; // subsets resulting from splitting trainExamples set on given attribute
//   let currTrainSubset = [];
  
//   for (const val of attributeValues) {
//     // subset of trainExamples that have specific attribute value val
//     currTrainSubset = trainExamples.filter((d) => d[attribute] === val); 
//     // if currTrainSubset is non-empty, add its contribution to the information gain (if it's empty, the weight is 0 anyway)
//     if (currTrainSubset.length) {
//       gain -= (currTrainSubset.length / trainExamples.length) 
//                       * entropy(currTrainSubset, target);
//     }
//     // add currTrainSubset to map of all subsets (trainSplitSubsets)
//     if (trainSplitSubsets[val] == undefined) {
//       trainSplitSubsets[val] = currTrainSubset;
//     }
//   }
//   const result = {"gain": gain, "split": trainSplitSubsets};
//   return result;
// }

// helper function to compute the Gini impurity of a set of trainExamples w.r.t. the given target
export function gini(trainExamples, target = "target", targetValues) {
  
  let tsa = computeTargetSharesArray(trainExamples, target, targetValues);
  
  let gini = tsa.reduce((acc, d) => acc - (d * d), 1);

  return gini;
}

// helper function to compute weighted Gini coefficient of an attribute on a set of training examples w.r.t. target
// NOTE: THIS ONLY WORKS ON CATEGORICAL ATTRIBUTES (DISCRETE VALUED)
export function weightedGiniCategorical(trainExamples, testExamples, attribute, attributeValues, target = "target", targetValues) {
  
  let weightedGini = 0;
  // Get all values that the attribute takes over _all original samples_ (not just the current trainExamples)!
  // Reason: we need to create an empty node if there is an attribute value not present in the current trainExamples,
  // since it might still be present in the testExamples at this node.
  // const attributeValues = getAttributeValues(trainExamples, attribute);

  const trainSplitResult = []; // subsets resulting from splitting trainExamples set on given attribute
  let currTrainSubset = [];

  const testSplitResult = []; // subsets resulting from splitting testExamples set on given attribute
  let currTestSubset = [];
  
  // we're doing an n-ary split here, thus, simply computing the weighted Gini coefficient
  // (no need for determining the optimal split point)
  for (const val of attributeValues) {
    // subset of trainExamples that have specific attribute value val
    currTrainSubset = trainExamples.filter((d) => d[attribute] === val); 
    // if currTrainSubset is non-empty, add its contribution to the weighted Gini impurity (if it's empty, the weight is 0 anyway)
    if (currTrainSubset.length) {
      weightedGini += (currTrainSubset.length / trainExamples.length) 
                      * gini(currTrainSubset, target, targetValues);
    }
    // add currTrainSubset to "map" of all subsets (trainSplitResult) (in either case - empty or non-empty)
    trainSplitResult.push(currTrainSubset);

    // Filter testExamples in the same way and add to testSplitResult:
    currTestSubset = testExamples.filter((d) => d[attribute] === val); 
    testSplitResult.push(currTestSubset);
  }

  const result = {
    weightedGini: weightedGini, 
    trainSplitResult: trainSplitResult, 
    testSplitResult: testSplitResult
  };

  return result;
}

/* 
  Analogous function for "special" binary splits on categorical features: 
  computes the weighted Gini impurity of produced by splitting off one attribute value ("value" parameter).
  (Handling this type of binary split on categorical attributes is actually very similar to handling
  binary splits on numerical attributes...)
*/
export function weightedGiniBinaryCategorical(trainExamples, testExamples, attribute, value, target = "target", targetValues) {
  
  // Binary split: subsets of training examples for left ("=== value") and right ("!== value") child, respectively.
  const trainLeftSubset = trainExamples.filter((d) => d[attribute] === value); 
  const trainRightSubset = trainExamples.filter((d) => d[attribute] !== value);

  // compute weighted Gini impurity of split at given threshold:
  // - if both subsets are non-empty, use normal formula
  // - if left subset empty, weighted Gini impurity is equal to gini of right subset
  // - if right subset empty, weighted Gini impurity is equal to gini of left subset
  // - (one subset must be non-empty, since otherwise the whole set would also be empty)
  let weightedGini;
  if (trainLeftSubset.length && trainRightSubset.length) {
    weightedGini = (trainLeftSubset.length / trainExamples.length) 
                            * gini(trainLeftSubset, target, targetValues) 
                     + (trainRightSubset.length / trainExamples.length) 
                            * gini(trainRightSubset, target, targetValues);
  } else if (trainRightSubset.length) { 
    weightedGini = (trainRightSubset.length / trainExamples.length) 
                            * gini(trainRightSubset, target, targetValues);
  } else if (trainLeftSubset.length) { 
    weightedGini = (trainLeftSubset.length / trainExamples.length) 
                            * gini(trainLeftSubset, target, targetValues);
  } else {
    weightedGini = Infinity;
    console.log("Something went wrong in weightedGiniBinaryCategorical: both subsets of trainExamples are empty!");
  }
 
  // Do same split on test data.
  const testLeftSubset = testExamples.filter((d) => d[attribute] === value); 
  const testRightSubset = testExamples.filter((d) => d[attribute] !== value);

  const result = {
    weightedGini: weightedGini, 
    trainSplitResult: [trainLeftSubset, trainRightSubset], 
    testSplitResult: [testLeftSubset, testRightSubset]
  };

  return result;
}

/* 
  Analogous function for numerical features: computes the weighted Gini impurity of the binary split 
  at a given split point (= "threshold" parameter).
*/
export function weightedGiniNumerical(trainExamples, testExamples, attribute, threshold, target = "target", targetValues) {
  
  // Binary split: subsets of training examples for left and right child, respectively.
  const trainLeftSubset = trainExamples.filter((d) => d[attribute] <= threshold); 
  const trainRightSubset = trainExamples.filter((d) => d[attribute] > threshold);

  // compute weighted Gini impurity of split of training data at given threshold 
  const weightedGini = (trainLeftSubset.length / trainExamples.length) 
                            * gini(trainLeftSubset, target, targetValues) 
                     + (trainRightSubset.length / trainExamples.length) 
                            * gini(trainRightSubset, target, targetValues);

  // Do same split on test data.
  const testLeftSubset = testExamples.filter((d) => d[attribute] <= threshold); 
  const testRightSubset = testExamples.filter((d) => d[attribute] > threshold);

  const result = {
    weightedGini: weightedGini, 
    trainSplitResult: [trainLeftSubset, trainRightSubset], 
    testSplitResult: [testLeftSubset, testRightSubset]
  };

  return result;
}

/* helper function that determines the best split point for a given continuous-valued attribute
 * on a set of examples w.r.t. categorical target (classification tree)
 *
 * new new version that _does_ save impurity and split result for all possible split points again...
 * returns the resulting array of all possible splits, plus the optimal one (the one w/ lowest weighted Gini)
 */
export function determineOptimalSplit(trainExamples, testExamples, attribute, target = "target", targetValues) {
  
  // console.log("HELLO from determineOptimalSplit!");
  
  // console.log("trainExamples: ");
  // console.log(trainExamples);
 
  // get all values of the (numerical) attribute present in the set of trainExamples, sort them (ascending)
  const attributeValues = getAttributeValues(trainExamples,attribute).sort((a, b) => a - b);
  
  // console.log("Values of current attribute '" + attribute + "':");
  // console.log(attributeValues);
  // console.log("attributeValues.length: " + attributeValues.length);
  
  // Array splits that saves the results of all possible splits – only threshold and weightedGini for each, 
  // otherwise RAM is flooded for Mushroom dataset...
  const splits = new Array();
  // Object optimalSplit that saves properties of the best split among the ones considered so far
  let optimalSplit = {
    threshold: null, 
    weightedGini: Infinity, 
    trainSplitResult: null, 
    testSplitResult: null
  };

  // do binary splits only, check each midpoint between val and next entry in attributeValues
  // define subsets as leftChild = { d | d[attribute] <= val } and rightChild = { d | d[attribute] > val }

  for (let i = 0; i < attributeValues.length - 1; i++) {
      
    // console.log("determineOptimalSplit, Iteration " + i);
    // console.log("Determining split point ... computing mean of entries " + i + " and " + Number(i+1) + " in 'attributeValues': ");
    // console.log("( " + attributeValues[i] + " + " + attributeValues[i+1] + ") / 2");
  
    const splitPoint = (attributeValues[i] + attributeValues[i+1]) / 2;

    // console.log("Split point: " + splitPoint);   
    
    // compute weighted Gini impurity of split at current splitPoint 
    // const currentSplit = {
    //   threshold: splitPoint,
    //   ...weightedGiniNumerical(trainExamples, testExamples, attribute, splitPoint, target, targetValues)
    // };

    // console.log("currentSplit:");
    // console.log(currentSplit);

    const { weightedGini, trainSplitResult, testSplitResult } 
          = weightedGiniNumerical(trainExamples, testExamples, attribute, splitPoint, target, targetValues);

    const currentSplit = {
      threshold: splitPoint,
      weightedGini
    };
    
    const count = splits.push(currentSplit);
    // console.log("number of splits in list: " + count);

    // console.log("pushed to array:");
    // console.log(currentSplit);

    // check if impurity is lower than the previous minimum: if yes, update optimalSplit accordingly 
    if (currentSplit.weightedGini < optimalSplit.weightedGini) {

      // console.log("Weighted Gini updated! Found lower impurity.");
      
      optimalSplit = { ...currentSplit, trainSplitResult, testSplitResult };

      // optimalSplit.threshold = splitPoint;
      // optimalSplit.weightedGini = weightedGini;
      // optimalSplit.trainSplitResult = trainSplitResult;
      // optimalSplit.testSplitResult = testSplitResult;

       
      // console.log("New split point: ");
      // console.log(splitPoint);
      // console.log("New (weighted Gini) impurity: ");   
      // console.log(optimalSplit.weightedGini);
      // console.log("New split result (left + right subset): ");
      // console.log(optimalSplit.trainSplitResult);
      
    }
  }

  splits.sort((a, b) => a.weightedGini - b.weightedGini);

  console.log("SPLITS, SORTED BY WEIGHTED GINI, ASCENDING:")
  console.log(splits);

  return {
    splits, 
    optimalSplit
  };
}

/* helper function that determines the best split point for a given categorical attribute
 * on a set of trainExamples w.r.t. categorical target (classification tree)
 *
 * very similar to the version for numerical attributes
 */
export function determineOptimalSplitBinaryCat(trainExamples, testExamples, attribute, attributeValues, target = "target", targetValues) {
  
  // console.log("HELLO from determineOptimalSplitBinaryCat!");
  
  // get all values of the categorical attribute over the set of trainExamples, no need to sort in cat. case
  // const attributeValues = getAttributeValues(trainExamples,attribute);
  // console.log("Values of current attribute '" + attribute + "':");
  // console.log(attributeValues);
  
  // Array splits that saves the results of all possible splits.
  const splits = new Array();
  // Object optimalSplit that saves properties of the best split among the ones considered so far
  let optimalSplit = {
    threshold: null, 
    weightedGini: Infinity, 
    trainSplitResult: null, 
    testSplitResult: null
  };

  // console.log("attributeValues.length: " + attributeValues.length);

  // do binary splits only, check each value in attributeValues
  // define subsets as leftChild = { d | d[attribute] === value } 
  //              and rightChild = { d | d[attribute] !== value }

  for (let i = 0; i < attributeValues.length; i++) {
    
    // console.log("determineOptimalSplit, Iteration " + i);
      
    const splitPoint = attributeValues[i];

    // console.log("Split point: " + splitPoint);

    // compute weighted Gini impurity of split at current splitPoint 
    // const currentSplit = {
    //   threshold: splitPoint,
    //   ...weightedGiniBinaryCategorical(trainExamples, testExamples, attribute, splitPoint, target, targetValues)
    // };

    // console.log("currentSplit:");
    // console.log(currentSplit);

    // compute weighted Gini impurity result of splitting off the value splitPoint of the given attribute
    const { weightedGini, trainSplitResult, testSplitResult } = 
       weightedGiniBinaryCategorical(trainExamples, testExamples, attribute, splitPoint, target, targetValues);
    
    const currentSplit = {
      threshold: splitPoint,
      weightedGini
    };
    
    const count = splits.push(currentSplit);
    // console.log("number of splits in list: " + count);

    // console.log("pushed to array:");
    // console.log(currentSplit);

    // check if impurity is lower than the previous minimum: if yes, update optimalSplit accordingly 
    if (currentSplit.weightedGini < optimalSplit.weightedGini) {

      // console.log("Weighted Gini updated! Found lower impurity.");

      optimalSplit = { ...currentSplit, trainSplitResult, testSplitResult };
      
      // optimalSplit.threshold = splitPoint;
      // optimalSplit.weightedGini = weightedGini;
      // optimalSplit.trainSplitResult = trainSplitResult;
      // optimalSplit.testSplitResult = testSplitResult;
         
      // console.log("New split point: ");
      // console.log(optimalSplit.threshold);
      // console.log("New (weighted Gini) impurity: ");   
      // console.log(optimalSplit.weightedGini);
      // console.log("New split result (left + right subset): ");
      // console.log(optimalSplit.trainSplitResult);
      // console.log("Corresponding test split result (left + right subset): ");
      // console.log(optimalSplit.testSplitResult);
      
    }
  }

  splits.sort((a, b) => a.weightedGini - b.weightedGini);

  console.log("SPLITS, SORTED BY WEIGHTED GINI, ASCENDING:")
  console.log(splits);

  return {
    splits, 
    optimalSplit
  };
}