/** The downloadable import template: our header plus two obviously fictional example rows. */
export const IMPORT_TEMPLATE_FILENAME = "eduflow-learners-template.csv";

export const IMPORT_TEMPLATE_CSV = [
  "admission_number,first_name,last_name,date_of_birth,class_name,grade",
  "EXAMPLE-001,Sample,Learner,2017-05-14,Grade 3A,3",
  "EXAMPLE-002,Test,Pupil,,Grade R Blue,R",
  "",
].join("\r\n");
