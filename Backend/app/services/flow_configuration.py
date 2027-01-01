from dataclasses import dataclass

from app.domain.entities.masterflow import MasterFlow


@dataclass(frozen=True)
class FlowComponentConfiguration:
    pkb_enabled: bool
    bbn1_enabled: bool
    bbn2_enabled: bool
    swd_enabled: bool
    stnk_enabled: bool
    tnkb_enabled: bool


class FlowConfigurationService:
    @staticmethod
    def _is_enabled(flag: str | None) -> bool:
        return flag not in (None, "", "0")

    def resolve(
        self,
        flow: MasterFlow | None,
        *,
        penerbitan_stnk: bool = False,
        penerbitan_tnkb: bool = False,
        perpanjangan_stnk: bool = False,
    ) -> FlowComponentConfiguration:
        if flow is None:
            return FlowComponentConfiguration(False, False, False, False, False, False)

        return FlowComponentConfiguration(
            pkb_enabled=self._is_enabled(flow.pkb),
            bbn1_enabled=self._is_enabled(flow.bbn1),
            bbn2_enabled=self._is_enabled(flow.bbn2),
            swd_enabled=self._is_enabled(flow.swd),
            stnk_enabled=(
                self._is_enabled(flow.stnkbaru)
                or self._is_enabled(flow.perpanjangstnk)
                or penerbitan_stnk
                or perpanjangan_stnk
            ),
            tnkb_enabled=self._is_enabled(flow.tnkb) or penerbitan_tnkb,
        )