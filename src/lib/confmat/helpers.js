/********** EVALUATION (Measures computed from Confusion Matrix) **********/

  /** Accuracy function **/
  // Parameter "train" is boolean, if true -> use training set, else test set 
  // (for confusion matrix and number of samples)
  export function computeAccuracy(confusionMatrix, numSamples) {
    // Accuracy: compute sum of all diagonal entries and divide that by properties.trainSamples
    const targetValues = Object.keys(confusionMatrix);
    let accuracy = 0;
    for (const tv of targetValues) {
      accuracy += confusionMatrix[tv][tv];
    }
    
    accuracy /= numSamples;

    return accuracy;
  }

  /** Precision function **/
  export function computePrecision(confusionMatrix) {
    // Precision: make array of same length as targetValues, populate with precision value per class

    const targetValues = Object.keys(confusionMatrix);
    const precisions = new Object();
    let sumAlongRow = new Object();
    
    for (const k of targetValues) {
      sumAlongRow[k] = 0;
      for (const j of targetValues) {
        sumAlongRow[k] += confusionMatrix[k][j]; 
      }

      // console.log("Computing precision for class " + k);
      // console.log("- sum along row: " + sumAlongRow[k]);
      // console.log("- diagonal entry " + confusionMatrix[k][k]);
      // console.log("-> resulting precision: " + confusionMatrix[k][k] + " divided by " + sumAlongRow[k])
      
      precisions[k] = confusionMatrix[k][k] / sumAlongRow[k];
    }
    return precisions;
  }

  /** Recall function **/
  export function computeRecall(confusionMatrix) {
    // Recall: make array of same length as targetValues, populate with recall value per class
    const targetValues = Object.keys(confusionMatrix);
    const recalls = new Object();
    let sumAlongCol = new Object(); 
    
    for (const k of targetValues) {
      sumAlongCol[k] = 0;
      for (const i of targetValues) {
        sumAlongCol[k] += confusionMatrix[i][k]; 
      }

      // console.log("Computing recall for class " + k);
      // console.log("- sum along column: " + sumAlongCol[k]);
      // console.log("- diagonal entry " + confusionMatrix[k][k]);
      // console.log("-> resulting precision: " + confusionMatrix[k][k] + " divided by " + sumAlongCol[k])
      
      recalls[k] = confusionMatrix[k][k] / sumAlongCol[k];
    }
    return recalls;
  }

  /** F-score function **/
  export function computeFScores(precisionDict, recallDict) {
    // F-scores: make array of same length as targetValues, populate with F-score value per class
    const targetValues = Object.keys(precisionDict);

    // console.log(targetValues);
    // console.log(Object.keys(recallDict));
    
    const fscores = new Object();
    
    for (const k of targetValues) {
      fscores[k] = 2 * ( (precisionDict[k]*recallDict[k]) / (precisionDict[k]+recallDict[k]) );      
    }
    
    return fscores;
  }