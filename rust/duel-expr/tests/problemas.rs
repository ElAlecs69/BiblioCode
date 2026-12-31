use bibliocode_duel_expr::problems::make_problem;

#[test]
fn mismos_problemas_que_javascript() {
    for line in include_str!("problemas.tsv").lines() {
        let c: Vec<&str> = line.split('\t').collect();
        let p = make_problem(c[0], c[1].parse().unwrap(), c[2], c[3].parse().unwrap()).unwrap();
        assert_eq!((p.prompt.as_str(), p.solution.as_str()), (c[4], c[5]), "{line}");
        assert_eq!(p.check(&p.solution), Ok(true), "{line}");
    }
}
