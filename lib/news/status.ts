import type {NewsFeed} from './types.ts';
export function newsCurationMessage(code:NonNullable<NewsFeed['curationError']>['code']|undefined):string {
  if(code==='auth')return '뉴스 요약에 사용하는 Codex 인증을 확인해야 해요. 서버에서 다시 로그인한 뒤 다시 확인을 눌러주세요.';
  if(code==='rate-limit')return 'Codex 사용 한도에 도달해 뉴스 요약을 잠시 멈췄어요. 한도가 회복되면 다시 확인해주세요.';
  if(code==='timeout')return '뉴스 요약 응답이 늦어 작업을 중단했어요. 다시 확인을 눌러 재시도할 수 있어요.';
  if(code==='unavailable')return '뉴스 요약에 사용하는 Codex 실행 도구를 시작하지 못했어요. 서버 연결을 확인해주세요.';
  if(code==='validation'||code==='invalid-output')return '뉴스 요약의 형식이나 출처를 검증하지 못했어요. 다시 확인을 눌러 재시도할 수 있어요.';
  return '뉴스를 정리하는 작업이 지연되고 있어요. 다시 확인을 눌러 재시도할 수 있어요.';
}
