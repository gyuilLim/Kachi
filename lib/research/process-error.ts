export type ProcessFailureCode = 'auth' | 'rate-limit' | 'timeout' | 'unavailable' | 'invalid-output' | 'cancelled' | 'output-limit' | 'failed';
const messages:Record<ProcessFailureCode,string>={
  auth:'요약에 사용하는 Codex 로그인이 만료됐거나 인증되지 않았어요. 서버에서 다시 로그인해주세요.',
  'rate-limit':'요약 서비스의 사용 한도에 도달했어요. 잠시 후 다시 시도해주세요.',
  timeout:'조사 응답이 늦어 중단했어요. 잠시 후 다시 시도해주세요.',
  unavailable:'조사에 필요한 실행 도구를 시작하지 못했어요. 서버 설정을 확인해주세요.',
  'invalid-output':'요약 결과의 형식을 확인하지 못했어요. 다시 시도해주세요.',
  cancelled:'조사를 중지했어요.',
  'output-limit':'조사 결과가 너무 커서 중단했어요.',
  failed:'조사 도구가 작업을 완료하지 못했어요. 잠시 후 다시 시도해주세요.',
};
export class ProcessFailure extends Error {
  code:ProcessFailureCode;
  constructor(code:ProcessFailureCode){super(messages[code]);this.name='ProcessFailure';this.code=code;}
}
// Inspect only the CLI's error envelope, never expose raw provider output,
// paths, session identifiers or credential material in a public response.
export function providerFailure(output:string,fallback:ProcessFailureCode='failed'):ProcessFailure {
  for(const line of [output,...output.split('\n')])try {
    const payload=JSON.parse(line);
    if(payload?.is_error===true||payload?.type==='error'||payload?.type==='turn.failed'){
      const text=[typeof payload.result==='string'?payload.result:'',typeof payload.error?.message==='string'?payload.error.message:'',typeof payload.message==='string'?payload.message:''].join(' ');
      if(/failed to authenticate|authentication_error|invalid.?api.?key|invalid.?oauth|not logged in|(?:login|token|credential|authentication).{0,100}(?:expired|time limit|cannot be renewed)|please.{0,40}(?:log in|login|sign in)|unauthorized/i.test(text))return new ProcessFailure('auth');
      if(/rate_limit_error|rate.?limit|usage limit|hit your limit|limit (?:reached|exceeded)|too many requests/i.test(text))return new ProcessFailure('rate-limit');
    }
  }catch{/* Non-JSON failures retain a generic, non-sensitive diagnosis. */}
  return new ProcessFailure(fallback);
}
